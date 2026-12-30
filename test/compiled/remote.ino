#include <IRremote.hpp>
void setup() { Serial.begin(9600); IrReceiver.begin(2); }
void loop() {
  if (IrReceiver.decode()) {
    Serial.print(IrReceiver.decodedIRData.protocol); Serial.print(' '); Serial.print(IrReceiver.decodedIRData.command, HEX);
    Serial.println(IrReceiver.decodedIRData.flags & IRDATA_FLAGS_IS_REPEAT ? " again" : "");
    IrReceiver.resume();
  }
}
