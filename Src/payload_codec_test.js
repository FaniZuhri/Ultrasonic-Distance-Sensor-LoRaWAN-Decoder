/**
 * @file payload_codec_test.js
 * @brief Standalone tool to test Milesight EM400-UDL payloads.
 */

// ============================================================================
// 1. HELPER FUNCTIONS
// ============================================================================

// Convert Hex String to Byte Array
function hexToBytes(hex) {
  var bytes = [];
  hex = hex.replace(/\s/g, ""); // Remove spaces
  for (var c = 0; c < hex.length; c += 2) {
    bytes.push(parseInt(hex.substr(c, 2), 16));
  }
  return bytes;
}

// Convert Byte Array to Hex String (for Serial Number)
function bytesToHex(arr) {
  var res = "";
  for (var k = 0; k < arr.length; k++) {
    var val = arr[k].toString(16);
    res += val.length === 1 ? "0" + val : val;
  }
  return res.toUpperCase();
}

// ============================================================================
// 2. MAIN DECODER LOGIC (The Core)
// ============================================================================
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
// 3. USER UTILITY: checkPayload()
// ============================================================================
function checkPayload(hexString) {
  console.log("------------------------------------------------");
  console.log("Input Payload: " + hexString);

  try {
    var inputBytes = hexToBytes(hexString);
    var result = Decoder(inputBytes, 85); // Port 85 is default
    console.log("Decoded Result:");
    console.log(result);
    return result;
  } catch (e) {
    console.error("Error parsing payload:", e.message);
  }
  console.log("------------------------------------------------");
}

// Usage Instructions will appear in console
console.log("✅ EM400-UDL Checker Loaded!");
console.log("👉 Usage: Type checkPayload('YOUR_HEX_HERE') and press Enter.");

// Test 1: Device Join Packet
checkPayload("ff0bffff0101ff166329c42903640033ff090100ff0a0101ff0f00");

// Test 2: Standard Sensor Data
checkPayload("0175640367f80004820101050001");

// Test 3: Distance Alarm
checkPayload("8482330701");

// Test 4: Temperature Alarm
checkPayload("8367220101");
