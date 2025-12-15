# Milesight EM400-UDL Payload Codec for UG65 Gateway

This repository contains a custom JavaScript payload decoder designed for the **Milesight EM400-UDL Ultrasonic Distance Sensor**. It is specifically optimized for deployment on the **Milesight UG65 LoRaWAN Gateway** with a focus on Building Management System (BMS) integration via **BACnet/IP**.

## 📂 Repository Structure

- **`src/payload_codec.js`**: The main decoder script. This is the **only file** you need to copy into the UG65 Gateway.
- **`src/payload_codec_unit_test.js`**: An automated unit test suite (Node.js) to validate logic against standard telemetry and edge cases.
- **`src/payload_codec_test.js`**: A standalone utility tool to manually check/debug raw hex payloads.
- **`assets/`**: Contains user guides for EM400-UDL and UG65.

## 🚀 Key Features

1.  **Unified Distance Metric**: 
    - Merges *Periodic Report* (Channel 04) and *Threshold Alarm* (Channel 84) into a single JSON key: `distance`.
    - **Benefit**: Ensures the BMS/BACnet server monitors a single *Analog Input Object* for liquid level, regardless of whether the data was triggered by a timer or an alarm event.
2.  **Robust Error Handling**: Handles signed integers for negative temperatures.
3.  **Device Management Parsing**: Decodes Join Packets/Device Info (Channel 0xFF) including Serial Number, Hardware, and Software versions.
4.  **ES5 Compatibility**: Written in strict ES5 JavaScript to ensure full compatibility with the UG65's embedded JS engine.

## 🛠️ Installation Guide (UG65)

1.  Log in to the **Milesight UG65 Web GUI**.
2.  Navigate to **Network Server** > **Payload Codec**.
3.  Click **Create New** (or edit an existing profile).
4.  Select **Payload Decoder Function**.
5.  Open `src/payload_codec.js` from this repository.
6.  **Copy and Paste** the entire content into the code editor box in UG65.
7.  Click **Save**.
8.  Go to **Device**, select your EM400 sensor, and assign this codec profile.

## 📊 BACnet Integration Guide

When configuring the **BACnet Server** on the UG65, map the decoded JSON keys to the following BACnet Object types:

| Sensor Data | JSON Key | Recommended BACnet Object | Unit |
| :--- | :--- | :--- | :--- |
| **Liquid Level / Distance** | `distance` | **Analog Input (AI)** | Millimeters (mm) |
| **Battery Level** | `battery` | **Analog Input (AI)** | Percent (%) |
| **Temperature** | `temperature` | **Analog Input (AI)** | Celsius (°C) |
| **Level Threshold Alarm** | `distance_alarm_status` | **Binary Input (BI)** | 0=Normal, 1=Alarm |
| **Tilt/Position Alarm** | `tilt_status` | **Binary Input (BI)** | 0=Normal, 1=Tilt |

> **Note on Tank Percentage:**
> This codec outputs **Raw Distance (mm)**. For multi-tank scalability, it is recommended to perform **Linear Scaling** (0-100%) on the BMS/SCADA side based on the specific dimensions of each tank.

## 🧪 Testing

### Prerequisites
- Node.js installed on your local machine.

### Running Automated Tests
Run the unit test suite to verify the logic against known vector payloads:
```bash
node src/payload_codec_unit_test.js
```

### Manual Testing

To manually check/debug raw hex payloads, run the standalone utility:
1. Open `src/payload_codec_test.js`.
2. Add your payload to the function call at the bottom.
3. Run the script.
```bash
node src/payload_codec_test.js
```
