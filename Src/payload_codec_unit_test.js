/**
 * @file payload_codec_unit_test.js
 * @brief Automated Unit Testing Suite for Milesight EM400-UDL Codec
 * @author Firmware Engineer
 * @details
 * This script imports the main 'Decoder' function from payload_codec.js and
 * runs a series of test vectors (Hex input vs Expected JSON output).
 * It verifies both Sensor Telemetry and Device Management (Channel 0xFF).
 * * @dependencies Node.js runtime
 */

// ----------------------------------------------------------------------------
// 1. IMPORTS & SETUP
// ----------------------------------------------------------------------------
// Import the Decoder function from the source of truth
const { Decoder } = require("./payload_codec.js");

/**
 * @brief Helper: Hex String to Byte Array
 * @param {string} hex - The raw hex string (e.g., "017564")
 * @returns {number[]} Array of bytes
 */
function hexToBytes(hex) {
  var bytes = [];
  hex = hex.replace(/\s/g, ""); // Sanitize input: remove spaces
  for (var c = 0; c < hex.length; c += 2) {
    bytes.push(parseInt(hex.substr(c, 2), 16));
  }
  return bytes;
}

// ----------------------------------------------------------------------------
// 2. TEST CASE DEFINITIONS
// ----------------------------------------------------------------------------
function runTests() {
  console.log("==================================================");
  console.log("STARTING EM400-UDL UNIT TESTS (Node.js Environment)");
  console.log("==================================================\n");

  var passed = 0;
  var failed = 0;

  // Define all test vectors here
  var tests = [
    {
      name: "1. Device Info (Join Packet)",
      // Payload containing SN (8 bytes), HW Ver, SW Ver, Class
      input: "ff0bff ff0101 ff166329c42903640033 ff090100 ff0a0101 ff0f00",
      expected: {
        power_on: true,
        protocol_version: 1,
        sn: "6329C42903640033", // Critical: Must verify 8-byte parsing
        hardware_version: "V1.0",
        software_version: "V1.1",
        device_class: "Class A",
      },
    },
    {
      name: "2. Periodic Report (Standard)",
      // Standard sensor data (Battery, Temp, Distance, Tilt)
      input: "017564 0367f800 04820101 050001",
      expected: {
        battery: 100,
        temperature: 24.8,
        distance: 257,
        tilt_status: 1,
      },
    },
    {
      name: "3. Distance Threshold Alarm",
      // Event-based packet for distance alarm
      input: "8482330701",
      expected: {
        distance: 1843,
        distance_alarm_status: 1, // 1 = Alarm Active
      },
    },
    {
      name: "4. Temperature Alarm",
      // Event-based packet for temp alarm
      input: "8367220101",
      expected: {
        temperature: 29.0,
        temp_alarm_status: 1,
      },
    },
    {
      name: "5. Negative Temperature Handling",
      // Signed Integer Test: 0xFFEC = -20
      input: "0367ECFF",
      expected: { temperature: -2.0 },
    },
  ];

  // ------------------------------------------------------------------------
  // 3. EXECUTION LOOP
  // ------------------------------------------------------------------------
  tests.forEach(function (test, index) {
    try {
      var inputBytes = hexToBytes(test.input);

      // Execute the Decoder (Port 85 is standard for Milesight)
      var result = Decoder(inputBytes, 85);
      var isPass = true;
      var failLog = [];

      // Compare Result vs Expected
      for (var key in test.expected) {
        if (result[key] !== test.expected[key]) {
          isPass = false;
          failLog.push(
            `   - Key '${key}': Expected [${test.expected[key]}] vs Got [${result[key]}]`
          );
        }
      }

      // Output Results
      if (isPass) {
        console.log(`[PASS] Test ${index + 1}: ${test.name}`);
        passed++;
      } else {
        console.error(`[FAIL] Test ${index + 1}: ${test.name}`);
        failLog.forEach((log) => console.error(log));
        failed++;
      }
    } catch (e) {
      console.error(`[CRITICAL ERROR] Test ${index + 1} crashed: ${e.message}`);
      failed++;
    }
  });

  console.log("\n==================================================");
  console.log(`SUMMARY: Passed: ${passed} | Failed: ${failed}`);
  console.log("==================================================");

  if (failed > 0) process.exit(1); // Exit with error code for CI/CD pipelines
}

// Execute
runTests();
