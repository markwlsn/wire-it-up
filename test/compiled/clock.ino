#include <Wire.h>
#include <RTClib.h>
#include <avr/wdt.h>
RTC_DS3231 rtc;
void setup() {
  Serial.begin(9600); rtc.begin();
  Serial.println(rtc.lostPower());
  rtc.adjust(DateTime(2027, 2, 28, 23, 59, 58));
  delay(3000);
  DateTime n = rtc.now(); char t[] = "YYYY-MM-DD hh:mm"; Serial.println(n.toString(t)); Serial.println(rtc.getTemperature());
  Serial.flush(); wdt_enable(WDTO_15MS); while (1);
}
void loop() {}
