#include <Encoder.h>
#include <Keypad.h>
Encoder knob(2, 3);
char keys[4][4] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};
byte rows[4] = {11, 10, 9, 8}, cols[4] = {7, 6, 5, 4};
Keypad pad = Keypad(makeKeymap(keys), rows, cols, 4, 4);
long was = 0;
void setup() { Serial.begin(9600); }
void loop() {
  long n = knob.read(); if (n != was && n % 4 == 0) { was = n; Serial.println(n / 4); }
  char k = pad.getKey(); if (k) Serial.println(k);
}
