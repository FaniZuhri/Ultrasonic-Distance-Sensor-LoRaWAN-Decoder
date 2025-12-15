/**
 * @brief Payload Decoder for Milesight EM400-UDL Ultrasonic Distance Sensor.
 * @details Decodes raw LoRaWAN frames into JSON format for Milesight UG65 Gateway.
 * Optimized for Building Management System (BMS) and BACnet integration
 * by unifying periodic and event-based data points.
 * @param {number[]} bytes - Array of bytes received from the sensor (uplink).
 * @param {number} port - The LoRaWAN application port.
 * @return {object} decoded - The JSON object containing mapped sensor data.
 */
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
    }
    else {
      break;
    }
  }

  return decoded;
}

// Export the Decoder function for Node.js environment
if (typeof module !== "undefined" && typeof module.exports !== "undefined") {
  module.exports = { Decoder };
}
