/**
 * @file payload_codec_test.js
 * @brief Manual Payload Checker Tool
 * @author Firmware Engineer
 * @details
 * A utility script to manually input Hex strings and view the parsed JSON.
 * Useful for debugging specific payloads from the field.
 */

// 1. IMPORT DECODER
const { Decoder } = require("./payload_codec.js");

/**
 * @brief Helper: Hex String to Byte Array
 */
function hexToBytes(hex) {
  var bytes = [];
  hex = hex.replace(/\s/g, "");
  for (var c = 0; c < hex.length; c += 2) {
    bytes.push(parseInt(hex.substr(c, 2), 16));
  }
  return bytes;
}

/**
 * @brief Validates and logs the output of a payload
 * @param {string} hexString - The raw LoRaWAN payload in Hex
 */
function checkPayload(hexString) {
  console.log("\n------------------------------------------------");
  console.log(`INPUT PAYLOAD: ${hexString}`);
  console.log("------------------------------------------------");

  try {
    var inputBytes = hexToBytes(hexString);

    // Call the imported Decoder function
    var result = Decoder(inputBytes, 85);

    // Pretty-print the JSON output
    console.log("DECODED OUTPUT:");
    console.log(JSON.stringify(result, null, 2)); // Indented JSON
  } catch (e) {
    console.error("PARSING ERROR:", e.message);
  }
}

// ============================================================================
// MANUAL TEST EXECUTION AREA
// ============================================================================
console.log(">>> EM400-UDL Manual Checker Initialized <<<");

// 1. Join Packet (Device Management)
checkPayload("ff0bff ff0101 ff166329c42903640033 ff090100 ff0a0101 ff0f00");

// 2. Standard Periodic Data
checkPayload("017564 0367f800 04820101 050001");

// 3. Distance Alarm
checkPayload("8482330701");

// 4. Temperature Alarm
checkPayload("8367220101");
