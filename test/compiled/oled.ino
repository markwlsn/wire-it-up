#include <Wire.h>
#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_1_HW_I2C u8g2(U8G2_R0, U8X8_PIN_NONE);
void setup() { u8g2.begin(); }
void loop() {
  u8g2.firstPage();
  do { u8g2.drawFrame(0, 0, 128, 64); u8g2.drawBox(10, 10, 20, 5); } while (u8g2.nextPage());
  delay(500);
}
