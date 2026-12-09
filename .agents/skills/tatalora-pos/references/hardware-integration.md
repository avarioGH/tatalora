# Hardware Integration

- Use adapter-based interfaces for: USB/HID barcode scanners, ESC/POS & network thermal printers (58mm / 80mm), cash drawers (kick via printer or USB), customer displays, scales, and EDC/payment terminals.
- Provide graceful fallback when hardware is disconnected; a printer failure must **never** abort or duplicate a completed sale.
- Document browser/OS/WebUSB/WebSerial limitations explicitly; never claim compatibility without physical/emulator verification.
