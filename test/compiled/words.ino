#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
byte heart[8] = {0, 10, 31, 31, 14, 4, 0, 0};
void setup() {
  Serial.begin(9600);
  Wire.begin();
  for (byte a = 1; a < 127; a++) { Wire.beginTransmission(a); if (!Wire.endTransmission()) { Serial.print(a, HEX); Serial.print(' '); } }
  Serial.println();
  lcd.init();
  lcd.createChar(1, heart);
  lcd.setCursor(3, 1);
  lcd.write(1);
  lcd.print(" 24\xDF""C");
  delay(200);
  lcd.backlight();
}
void loop() {}
