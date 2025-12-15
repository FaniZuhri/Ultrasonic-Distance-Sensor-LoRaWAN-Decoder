/**
 * @file payload_codec_unit_test.js
 * @brief Unit Testing Suite for Milesight EM400-UDL (ES5 Compatible)
 * @details Validates Sensor Telemetry AND Device Management parsing.
 */

// 1. HELPER: Hex String to Byte Array
function hexToBytes(hex) {
    var bytes = [];
    // Remove any spaces from input string
    hex = hex.replace(/\s/g, "");
    for (var c = 0; c < hex.length; c += 2) {
        bytes.push(parseInt(hex.substr(c, 2), 16));
    }
    return bytes;
}

// 2. THE DECODER (MOCK - Use your actual decoder in production)
// Paste your payload_codec.js content here if running standalone.
// For this test script, we assume the Decoder function is available.
function Decoder(bytes, port) {
  var decoded = {};
  var i = 0;

  // Helper: Convert byte array to Hex String (for Serial Number)
  function bytesToHex(arr) {
    var res = "";
    for (var k = 0; k < arr.length; k++) {
      var val = arr[k].toString(16);
      res += val.length === 1 ? "0" + val : val;
    }
    return res.toUpperCase();
  }

  while (i < bytes.length) {
    var channel_id = bytes[i++];
    var channel_type = bytes[i++];

    // ----------------------------------------------------------------
    // POWER STATUS
    // ----------------------------------------------------------------
    // Channel 01: Battery Level
    if (channel_id === 0x01 && channel_type === 0x75) {
      decoded.battery = bytes[i];
      i += 1;
    }

    // ----------------------------------------------------------------
    // TEMPERATURE DATA (Regular & Alarm)
    // ----------------------------------------------------------------
    // Channel 03: Periodic Report
    // Channel 83: Threshold Alarm Event
    else if (
      (channel_id === 0x03 || channel_id === 0x83) &&
      channel_type === 0x67
    ) {
      // Little-Endian conversion: Combine 2 bytes
      var temp = (bytes[i + 1] << 8) | bytes[i];

      /**
       * @note Handle signed 16-bit integer for negative temperatures.
       * If the combined value > 32767, it represents a negative number
       * in 2's complement format.
       */
      if (temp > 32767) {
        temp -= 65536;
      }
      decoded.temperature = temp / 10; // Unit: Celsius

      // Handle specific Alarm Status byte for Channel 83
      if (channel_id === 0x83) {
        decoded.temp_alarm_status = bytes[i + 2]; // 0=Dismiss, 1=Alarm
        i += 3;
      } else {
        i += 2;
      }
    }

    // ----------------------------------------------------------------
    // DISTANCE / LEVEL DATA (Regular & Alarm)
    // ----------------------------------------------------------------
    // Channel 04: Periodic Report
    // Channel 84: Threshold Alarm Event
    else if (
      (channel_id === 0x04 || channel_id === 0x84) &&
      channel_type === 0x82
    ) {
      var dist = (bytes[i + 1] << 8) | bytes[i];

      /**
       * @note CRITICAL FOR BACNET INTEGRATION:
       * We assign both Periodic (Ch 04) and Alarm (Ch 84) distance values
       * to the SAME 'decoded.distance' key. This ensures the BMS/BACnet
       * server monitors a single Analog Input Object for the liquid level,
       * maintaining data continuity regardless of the trigger source.
       */
      decoded.distance = dist; // Unit: mm

      // Handle specific Alarm Status byte for Channel 84
      if (channel_id === 0x84) {
        decoded.distance_alarm_status = bytes[i + 2]; // 0=Dismiss, 1=Alarm
        i += 3;
      } else {
        i += 2;
      }
    }

    // ----------------------------------------------------------------
    // DEVICE STATUS
    // ----------------------------------------------------------------
    // Channel 05: Tilt Status
    else if (channel_id === 0x05 && channel_type === 0x00) {
      decoded.tilt_status = bytes[i]; // 0=Normal, 1=Tilt
      i += 1;
    }

    // =================================================================
    // DEVICE MANAGEMENT (Channel 0xFF)
    // =================================================================
    else if (channel_id === 0xff) {
      switch (channel_type) {
        case 0x0b: // Power On (1 Byte)
          decoded.power_on = true; // Value is reserved (ff), just flag it
          i += 1;
          break;
        case 0x01: // Protocol Version (1 Byte)
          decoded.protocol_version = bytes[i];
          i += 1;
          break;
        case 0x16: // Serial Number (8 Bytes)
          decoded.sn = bytesToHex(bytes.slice(i, i + 8));
          i += 8;
          break;
        case 0x09: // Hardware Version (2 Bytes)
          // Format: V{major}.{minor}
          decoded.hardware_version = "V" + bytes[i] + "." + bytes[i + 1];
          i += 2;
          break;
        case 0x0a: // Software Version (2 Bytes)
          decoded.software_version = "V" + bytes[i] + "." + bytes[i + 1];
          i += 2;
          break;
        case 0x0f: // Device Type/Class (1 Byte)
          var classes = ["Class A", "Class B", "Class C"];
          decoded.device_class = classes[bytes[i]] || "Unknown";
          i += 1;
          break;
        default:
          // Unknown 0xFF type, break loop to prevent error
          i = bytes.length;
          break;
      }
    } else {
      break;
    }
  }

  return decoded;
}
// ============================================================================

// 3. TEST SUITE
function runTests() {
    console.log("Starting EM400-UDL Unit Tests (ES5)...");
    var passed = 0;
    var failed = 0;

    var tests = [
      {
        name: "1. Device Info (Join Packet)",
        // [cite_start]// [cite: 3672] - Based on manual join packet structure
        input: "ff0bff ff0101 ff166329c42903640033 ff090100 ff0a0101 ff0f00",
        expected: {
          power_on: true,
          protocol_version: 1,
          sn: "6329C42903640033", // Note: Your codec handles 8-byte SN in the switch case
          hardware_version: "V1.0",
          software_version: "V1.1",
          device_class: "Class A",
        },
      },
      {
        name: "2. Periodic Report (Standard)",
        // [cite_start]// [cite: 3675] - Standard uplink example
        input: "017564 0367f800 04820101 050001",
        expected: {
          battery: 100,
          temperature: 24.8,
          distance: 257,
          tilt_status: 1, // 0x01 = Tilt
        },
      },
      {
        name: "3. Distance Threshold Alarm",
        // [cite_start]// [cite: 3677] - Distance alarm example
        input: "8482330701",
        expected: {
          distance: 1843,
          distance_alarm_status: 1,
        },
      },
      {
        name: "4. Temperature Alarm",
        // [cite_start]// [cite: 3681] - Temp alarm example
        input: "8367220101",
        expected: {
          temperature: 29.0,
          temp_alarm_status: 1,
        },
      },
      {
        name: "5. Negative Temperature",
        input: "0367ECFF", // FFEC = -20 => -2.0 C
        expected: { temperature: -2.0 },
      },
    ];

    for (var t = 0; t < tests.length; t++) {
        var test = tests[t];
        var inputBytes = hexToBytes(test.input);
        
        // [cite_start]// Pass port 85 as default [cite: 3522]
        var result = Decoder(inputBytes, 85); 
        var isPass = true;
        var failMsg = "";

        for (var key in test.expected) {
            // Check if key exists and value matches
            if (result[key] !== test.expected[key]) {
                isPass = false;
                failMsg += " [Key: " + key + " | Expected: " + test.expected[key] + " | Got: " + result[key] + "]";
            }
        }

        if (isPass) {
            console.log("[PASS] " + test.name);
            passed++;
        } else {
            console.error("[FAIL] " + test.name + failMsg);
            failed++;
        }
    }

    console.log("\nTest Complete. Passed: " + passed + ", Failed: " + failed);
}

// Run tests
// Ensure your Decoder function from payload_codec.js is loaded first!
runTests();