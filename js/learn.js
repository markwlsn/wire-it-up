/* WireItUp — guided projects and find-the-fault challenges.
   A project is data: each step adds parts and wires to a finished example. The app writes the instructions from that,
   and checks a student's circuit by how it is connected, so any layout works.
   Shorthand: part [id, type, column, row, rotation, value], wire 'a11-tp11' or 'U:D9-a4'. Rows are breadboard letters. */
'use strict';
const ROWY = { a: 4, b: 5, c: 6, d: 7, e: 8, f: 11, g: 12, h: 13, i: 14, j: 15 };
const BB = { id: 'B', t: 'bb', x: 29, y: 6 }, UNO = { id: 'U', t: 'uno', x: 3, y: 6 };
/* An LED with its resistor in one tidy cell: signal enters at the top of column c, − goes to the bottom rail */
const cell = (id, c, v) => ({ p: [['R' + id, 'res', c, 'd', 1, 220], ['L' + id, 'led', c, 'j', 0, v]], w: [`L${id}:−-bn${c + 1}`] });
const GNDLOW = 'U:GND2-bn1', GNDTOP = 'U:GND3-tn1', V5 = 'U:5V-bp1';

const PROJECTS = [
  {
    id: 'blink', title: 'Blink an LED', about: 'Your first circuit and your first sketch.', steps: [
      { t: 'Add an LED and a resistor', ...cell('1', 4, 'red'), why: 'The resistor keeps the current low enough for the LED. Without it, the LED burns out.' },
      { t: 'Connect it to the Uno', w: ['U:D9-a4', GNDLOW], why: 'Current leaves pin 9, passes the resistor and the LED, and returns to GND. A circuit always needs that full loop.' },
      { t: 'Make it blink', code: 1, why: 'digitalWrite turns the pin on (5 V) and off (0 V). delay waits, in thousandths of a second.' }],
    code: `const int ledPin = 9;

void setup() {
  pinMode(ledPin, OUTPUT);
}

void loop() {
  digitalWrite(ledPin, HIGH);  // LED on
  delay(1000);                 // wait 1 second
  digitalWrite(ledPin, LOW);   // LED off
  delay(1000);
}
`, tries: ['Change both delays to 100.', 'Make it blink twice, then pause.', 'Take the resistor out and see what happens.']
  },
  {
    id: 'traffic', title: 'Traffic light', about: 'Three LEDs that take turns.', steps: [
      { t: 'Add the red light', ...cell('1', 4, 'red'), why: 'Each LED gets its own resistor, so each one gets the right current.' },
      { t: 'Add the yellow and green lights', p: [...cell('2', 9, 'yellow').p, ...cell('3', 14, 'green').p], w: ['L2:−-bn10', 'L3:−-bn15'], why: 'All three share the − rail. That saves a lot of wires.' },
      { t: 'Connect the Uno', w: ['U:D10-a4', 'U:D9-a9', 'U:D8-a14', GNDLOW], why: 'One pin controls one light.' }, { t: 'Run the sequence', code: 1, why: 'The function light() saves you from writing the same three lines for each colour.' }],
    code: `const int red = 10, yellow = 9, green = 8;

void light(int r, int y, int g, int ms) {
  digitalWrite(red, r);
  digitalWrite(yellow, y);
  digitalWrite(green, g);
  delay(ms);
}

void setup() {
  pinMode(red, OUTPUT);
  pinMode(yellow, OUTPUT);
  pinMode(green, OUTPUT);
}

void loop() {
  light(HIGH, LOW, LOW, 3000);
  light(LOW, LOW, HIGH, 3000);
  light(LOW, HIGH, LOW, 1000);
}
`, tries: ['Make green blink three times before it turns yellow.', 'Add a button for people who want to cross.']
  },
  {
    id: 'button', title: 'Button and LED', about: 'Read a button and remember its state.', steps: [
      { t: 'Add the LED', p: cell('1', 4, 'green').p, w: ['L1:−-bn5', 'U:D9-a4', GNDLOW], why: 'Same LED cell as before.' },
      { t: 'Add the button', p: [['K', 'btn', 20, 'e', 0]], w: ['U:D2-a20', 'j22-bn22'], why: 'One side goes to pin 2 and the other to GND. Pressing it pulls the pin down to 0 V.' },
      { t: 'Toggle with each press', code: 1, why: 'INPUT_PULLUP holds the pin at 5 V until the button is pressed. Without it the pin floats and reads random values.' }],
    code: `const int button = 2, led = 9;
bool on = false;
int before = HIGH;

void setup() {
  pinMode(button, INPUT_PULLUP);
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int now = digitalRead(button);
  if (before == HIGH && now == LOW) {   // just pressed
    on = !on;
    digitalWrite(led, on);
    Serial.println(on ? "LED on" : "LED off");
  }
  before = now;
  delay(20);                            // ignore contact bounce
}
`, tries: ['Change INPUT_PULLUP to INPUT and watch the pin go wild.', 'Count the presses and print the total.']
  },
  {
    id: 'dimmer', title: 'Light dimmer', about: 'Turn a knob to set the brightness.', steps: [
      { t: 'Add the LED', p: cell('1', 4, 'yellow').p, w: ['L1:−-bn5', 'U:D9-a4', GNDLOW], why: 'Pin 9 is marked PWM, so it can fade.' },
      { t: 'Add the knob', p: [['P', 'pot', 20, 'e', 0, 10000]], w: ['U:5V-tp1', GNDTOP, 'tn20-a20', 'tp22-a22', 'a21-U:A0'], why: 'The middle leg gives a voltage between 0 and 5 V, depending on the knob.' },
      { t: 'Read it and fade', code: 1, why: 'analogRead gives 0 to 1023. analogWrite wants 0 to 255. map() converts between them.' }],
    code: `const int knob = A0, led = 9;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(knob);               // 0 to 1023
  int bright = map(value, 0, 1023, 0, 255);   // 0 to 255
  analogWrite(led, bright);
  Serial.println(bright);
  delay(50);
}
`, tries: ['Open Measure, put the probes on pin 9 and GND, and watch the PWM wave change.', 'Make the knob control the blink speed instead.']
  },
  {
    id: 'night', title: 'Automatic night light', about: 'An LED that turns on when it gets dark.', steps: [
      { t: 'Add the LED', p: cell('1', 4, 'white').p, w: ['L1:−-bn5', 'U:D9-a4', GNDLOW], why: 'This is the lamp.' },
      { t: 'Add the light sensor', p: [['S', 'ldr', 20, 'e', 0], ['R2', 'res', 21, 'b', 0, 10000]], w: ['U:5V-tp1', GNDTOP, 'tp20-a20', 'a25-tn25', 'a21-U:A0'], why: 'The sensor and the 10 kΩ resistor share 5 V between them. More light means more voltage at A0.' },
      { t: 'Switch at dusk', code: 1, why: 'The two different limits stop the lamp from flickering when the light is right at the edge.' }],
    code: `const int sensor = A0, lamp = 9;

void setup() {
  pinMode(lamp, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(sensor);
  Serial.println(light);
  if (light < 400) digitalWrite(lamp, HIGH);
  if (light > 500) digitalWrite(lamp, LOW);
  delay(100);
}
`, tries: ['Click the sensor and move its Light slider.', 'Fade the lamp up slowly instead of switching it.']
  },
  {
    id: 'parking', title: 'Parking sensor', about: 'Beeps faster as something gets closer.', steps: [
      { t: 'Connect the ultrasonic sensor', p: [['S', 'sonar', 0, 0, 0, null, 8, 29]], w: ['U:5V-S:VCC', 'U:GND1-S:GND', 'U:D7-S:TRIG', 'U:D6-S:ECHO'], why: 'It sends a click of sound from TRIG and times the echo on ECHO.' },
      { t: 'Add the buzzer and a warning light', p: [['Z', 'buz', 20, 'e', 0], ...cell('1', 4, 'red').p], w: ['U:D8-a20', 'a23-tn23', GNDTOP, 'U:D9-a4', 'L1:−-bn5', 'bn29-tn29'], why: 'Sound and light together are easier to notice.' },
      { t: 'Measure the distance', code: 1, why: 'Sound travels 1 cm in about 29 microseconds. It goes there and back, so divide by 58.' }],
    code: `const int trig = 7, echo = 6, buzzer = 8, led = 9;

long distanceCm() {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  return pulseIn(echo, HIGH) / 58;
}

void setup() {
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  long cm = distanceCm();
  Serial.print(cm);
  Serial.println(" cm");
  if (cm > 100) {                 // nothing near
    digitalWrite(led, LOW);
    delay(200);
  } else {
    tone(buzzer, 1000, 60);
    digitalWrite(led, HIGH);
    delay(60);
    digitalWrite(led, LOW);
    delay(cm * 6);                // closer means faster
  }
}
`, tries: ['Click the sensor and drag its Distance slider.', 'Keep the tone on when the distance is under 10 cm.']
  },
  {
    id: 'servo', title: 'Servo knob', about: 'A motor that follows your hand.', steps: [
      { t: 'Add the knob', p: [['P', 'pot', 20, 'e', 0, 10000]], w: ['U:5V-tp1', GNDTOP, 'tn20-a20', 'tp22-a22', 'a21-U:A0'], why: 'The knob gives the angle you want.' },
      { t: 'Connect the servo', p: [['M', 'servo', 0, 0, 0, null, 30, 29]], w: ['M:SIG-U:D9', 'M:V+-bp2', 'M:GND-bn1', 'bp29-tp29', 'bn27-tn27'], why: 'A servo has three wires: power, GND and a signal that tells it the angle.' },
      { t: 'Follow the knob', code: 1, why: 'The Servo library sends the timing pulses for you. You only give it an angle.' }],
    code: `#include <Servo.h>
Servo arm;

void setup() {
  arm.attach(9);
}

void loop() {
  int angle = map(analogRead(A0), 0, 1023, 0, 180);
  arm.write(angle);
  delay(15);
}
`, tries: ['Make it sweep back and forth on its own.', 'Use two buttons, one for left and one for right.']
  },
  {
    id: 'weather', title: 'Weather display', about: 'Temperature and humidity on a screen.', steps: [
      { t: 'Connect the screen', p: [['D', 'lcd', 0, 0, 0, null, 29, 29]], w: ['U:5V-bp1', GNDLOW, 'D:VCC-bp4', 'D:GND-bn3', 'D:SDA-U:A4', 'D:SCL-U:A5'], why: 'I2C needs only two signal wires. Any I2C part can share them.' },
      { t: 'Connect the sensor', p: [['S', 'dht', 0, 0, 0, null, 14, 29]], w: ['S:VCC-bp2', 'S:GND-bn2', 'S:DATA-U:D2'], why: 'One data wire carries both readings.' },
      { t: 'Show the readings', code: 1, why: 'isnan() checks for a failed reading. Real sensors do fail sometimes.' }],
    code: `#include <LiquidCrystal_I2C.h>
#include <DHT.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
DHT dht(2, DHT11);

void setup() {
  lcd.init();
  lcd.backlight();
  dht.begin();
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  lcd.setCursor(0, 0);
  if (isnan(t) || isnan(h)) {
    lcd.print("Check the sensor");
  } else {
    lcd.print("Temp: ");
    lcd.print(t, 1);
    lcd.print(" C   ");
    lcd.setCursor(0, 1);
    lcd.print("Humidity: ");
    lcd.print(h, 0);
    lcd.print("%  ");
  }
  delay(1000);
}
`, tries: ['Click the sensor and change the weather.', 'Show “Too hot!” above 35 °C.']
  },
  {
    id: 'motor', title: 'Fan with a transistor', about: 'Drive something too strong for a pin.', steps: [
      { t: 'Add the transistor', p: [['Q', 'npn', 20, 'e', 0], ['R1', 'res', 21, 'a', 0, 1000]], w: ['b20-tn20', GNDTOP, 'U:D9-c25'], why: 'A small current into B lets a large current flow from C to E. The Uno pin only has to give the small one.' },
      { t: 'Add the motor', p: [['M', 'motor', 0, 0, 0, null, 48, 28]], w: ['U:5V-tp1', 'M:+-bp20', 'bp29-tp29', 'M:−-d22'], why: 'The motor’s current goes through the transistor, never through a pin.' },
      { t: 'Add the safety diode', p: [['D', 'dio', 22, 'b', 0]], w: ['a26-tp26'], why: 'A motor kicks back a voltage spike when it stops. The diode gives that spike a safe path.' },
      { t: 'Control the speed', code: 1, why: 'PWM switches the motor very fast. More time on means more speed.' }],
    code: `const int fan = 9;

void setup() {
  pinMode(fan, OUTPUT);
}

void loop() {
  for (int speed = 0; speed <= 255; speed += 5) {
    analogWrite(fan, speed);
    delay(60);
  }
  delay(2000);
  analogWrite(fan, 0);
  delay(1500);
}
`, tries: ['Connect the motor straight to pin 9 and read the warning.', 'Add a temperature sensor and turn the fan on when it is hot.']
  },
  {
    id: 'counter', title: 'Digit counter', about: 'Count from 0 to 9 on a 7-segment display.', base: 'uno', steps: [
      { t: 'Add the display', p: [['D', 'seg', 13, 'd', 0]], w: ['a15-tn15', GNDTOP], why: 'It is eight LEDs in one package. K is the − leg they all share.' },
      { t: 'Wire the top segments', p: [['Ra', 'res', 16, 'c', 0, 330], ['Rb', 'res', 17, 'b', 0, 330], ['Rf', 'res', 14, 'c', 2, 330], ['Rg', 'res', 13, 'b', 2, 330]], w: ['U:D2-a20', 'U:D3-a21', 'U:D7-a10', 'U:D8-a9'], why: 'Every segment needs its own resistor.' },
      { t: 'Wire the bottom segments', p: [['Re', 'res', 13, 'i', 2, 330], ['Rd', 'res', 14, 'j', 2, 330], ['Rc', 'res', 16, 'i', 0, 330]], w: ['U:D6-g9', 'U:D5-g10', 'U:D4-g20'], why: 'Seven pins control seven segments.' },
      { t: 'Count up', code: 1, why: 'Each number is a pattern of bits. bitRead picks out one bit at a time.' }],
    code: `// one bit per segment: gfedcba
const byte digits[] = {
  B00111111, B00000110, B01011011, B01001111, B01100110,
  B01101101, B01111101, B00000111, B01111111, B01101111
};

void setup() {
  for (int pin = 2; pin <= 8; pin++) pinMode(pin, OUTPUT);
}

void show(int n) {
  for (int s = 0; s < 7; s++) {
    digitalWrite(2 + s, bitRead(digits[n], s));
  }
}

void loop() {
  for (int n = 0; n <= 9; n++) {
    show(n);
    delay(800);
  }
}
`, tries: ['Count down from 9.', 'Show the letters A to F.']
  },
  {
    id: 'gates', title: 'Logic gates by hand', about: 'Two switches, one AND gate, no code.', base: 'bat5', steps: [
      { t: 'Power the chip', p: [['G', 'ic', 10, 'e', 0, '7408']], w: ['V:+-tp1', 'V:−-tn1', 'a10-tp10', 'j16-bn16', 'bn29-tn29'], why: 'Every logic chip needs power. Pin 14 is + and pin 7 is −.' },
      { t: 'Add two switches', p: [['A', 'sw', 20, 'e', 0], ['C', 'sw', 25, 'e', 0]], w: ['a20-tn20', 'a22-tp22', 'a25-tn25', 'a27-tp27', 'a21-j10', 'a26-j11'], why: 'Each switch gives a clear 0 or 1. An input that is left loose can read as anything.' },
      { t: 'Show the answer', p: cell('1', 3, 'green').p, w: ['L1:−-bn4', 'j12-a3'], run: 1, why: 'An AND gate gives 1 only when both inputs are 1.' }],
    tries: ['Flip the switches and write down the truth table.', 'Click the chip and change it to OR, NAND or XOR.']
  },
  {
    id: 'timer', title: 'Blinker with a 555', about: 'Timing with a chip instead of code.', base: 'bat9', steps: [
      { t: 'Power the 555', p: [['T', 'ne555', 10, 'e', 0]], w: ['V:+-tp1', 'V:−-tn1', 'a10-tp10', 'j10-bn10', 'bn29-tn29', 'j13-bp13', 'bp28-tp28'], why: 'RST is held at + so the timer is always allowed to run.' },
      { t: 'Set the timing', p: [['R1', 'res', 11, 'b', 2, 1000], ['R2', 'res', 12, 'c', 0, 10000], ['K', 'cap', 20, 'e', 0, 47]], w: ['a7-tp7', 'a11-a16', 'd12-g11', 'b12-a20', 'a21-tn21'], why: 'The capacitor fills through the resistors, then empties through R2. The 555 flips each time it reaches a limit.' },
      { t: 'Add the light', p: [['R3', 'res', 26, 'd', 1, 470], ['L1', 'led', 26, 'j', 0, 'red']], w: ['j12-a26', 'L1:−-bn27'], run: 1, why: 'It blinks about 1.5 times a second, with no program at all.' }],
    tries: ['Change the capacitor to 10 µF.', 'Put the probes on THR and GND and watch the capacitor charge.']
  },
  {
    id: 'acdc', title: 'AC to 5 V DC', about: 'Build a power supply one part at a time.', base: 'tr', scope: [5, 'T:AC1', 'T:AC2'], steps: [
      { t: 'Start with the transformer', w: ['T:AC1-a5', 'T:AC2-a13'], run: 1, why: 'A smooth wave that swings above and below zero. This is AC. The transformer already shrank 220 V to a safer 9 V.', pr: ['T:AC1', 'T:AC2'] },
      { t: 'Block half the wave', p: [['D1', 'dio', 5, 'c', 0], ['Z', 'load', 23, 'b', 2, 100]], w: ['a9-tp9', 'a23-tp23', 'a19-tn19', 'b13-tn13'], run: 1, why: 'The bottom half is gone. A diode lets current through in one direction only.', pr: ['D1:K', 'Z:2'] },
      { t: 'Use both halves', cut: ['b13-tn13'], p: [['D2', 'dio', 13, 'd', 2], ['D3', 'dio', 9, 'g', 2], ['D4', 'dio', 9, 'h', 0]], w: ['e5-f5', 'e13-f13', 'j9-bn9', 'bn1-tn1'], run: 1, why: 'The bottom half is flipped up, not wasted. Four diodes like this are called a bridge rectifier.', tries: ['Turn one diode around and see what happens.'], pr: ['D1:K', 'D3:A'] },
      { t: 'Fill the gaps', p: [['C', 'cap', 26, 'e', 0, 1000]], w: ['a26-tp26', 'a27-tn27'], run: 1, why: 'The bumps are nearly flat. The capacitor stores charge at each peak and gives it back in between. What is left is called ripple.', tries: ['Change it to 100 µF.', 'Put it in backwards.'], pr: ['D1:K', 'D3:A'] },
      { t: 'Hold it at 5 V', p: [['Q', 'reg', 23, 'g', 2]], w: ['e23-f23', 'j22-bn22', 'j21-bp21'], run: 1, why: 'A flat 5 V line. The 7805 turns the extra voltage into heat, so its output stays steady.', tries: ['Set the capacitor to 47 µF. Can the 7805 still hold 5 V?'], pr: ['Q:OUT', 'Q:GND'] },
      { t: 'Power something', p: [['R', 'res', 29, 'f', 2, 220], ['L', 'led', 25, 'j', 0, 'red']], w: ['j29-bp29', 'L:−-bn26'], run: 1, why: 'You built a power supply. AC from the wall became steady DC that lights an LED.', pr: ['Q:OUT', 'Q:GND'] }],
    tries: ['Change the load to 22 Ω and watch the ripple grow.'], warn: 'Do not build the 220 V side at home. For a real build, start from a low-voltage AC adapter.'
  },
  {
    id: 'lights8', title: 'Eight lights, three pins', about: 'A shift register gives the Uno more outputs.', steps: [
      { t: 'Power the chip', p: [['S', 'hc595', 3, 'e', 0]], w: [V5, GNDLOW, 'bp29-tp29', 'bn28-tn28', 'a3-tp3', 'a9-tp9', 'a6-tn7', 'j10-bn10'], why: 'MR at 5 V means “don’t erase”. OE at GND means “outputs on”.' },
      { t: 'Connect the Uno', w: ['U:D4-a5', 'U:D5-a7', 'U:D6-a8'], why: 'DS carries one bit at a time. SHCP pushes it into the chip. STCP shows all eight at once.' },
      { t: 'Add eight lights', p: range(8).flatMap(i => cell(i + 1, 13 + i * 2, ['red', 'yellow', 'green', 'blue'][i >> 1]).p), w: [...range(8).map(i => `L${i + 1}:−-bn${[14, 16, 17, 20, 22, 23, 26, 28][i]}`), 'a4-a13', ...range(7).map(i => `j${3 + i}-a${15 + i * 2}`)], why: 'Every light still needs its own resistor.' },
      { t: 'Send a pattern', code: 1, why: 'shiftOut() sends a whole byte. Each bit of the byte is one light.' }],
    code: `const int data = 4, latch = 5, clock = 6;

void show(byte lights) {
  digitalWrite(latch, LOW);
  shiftOut(data, clock, MSBFIRST, lights);
  digitalWrite(latch, HIGH);  // now all eight change together
}

void setup() {
  pinMode(data, OUTPUT);
  pinMode(latch, OUTPUT);
  pinMode(clock, OUTPUT);
}

void loop() {
  for (int i = 0; i < 8; i++) {
    show(1 << i);
    delay(120);
  }
  for (int i = 6; i > 0; i--) {
    show(1 << i);
    delay(120);
  }
}
`, tries: ['Show your own pattern: show(0b10101010);', 'Count from 0 to 255 in binary.', 'Take away the latch wire. What do you see?']
  },
  {
    id: 'lock', title: 'Keypad lock', about: 'Type a secret code to open a door.', steps: [
      { t: 'Connect the keypad', p: [['K', 'keypad', 0, 0, 0, null, 3, 27]], w: ['U:D9-K:R1', 'U:D8-K:R2', 'U:D7-K:R3', 'U:D6-K:R4', 'U:D5-K:C1', 'U:D4-K:C2', 'U:D3-K:C3', 'U:D2-K:C4'], why: 'Sixteen keys on eight wires. Each key joins one row to one column, and the Uno finds out which.' },
      { t: 'Add the bolt', p: [['M', 'servo', 0, 0, 0, null, 24, 29]], w: [V5, GNDLOW, 'M:V+-bp4', 'M:GND-bn3', 'U:D10-M:SIG'], why: 'The servo turns the bolt: 0° is locked and 90° is open.' },
      { t: 'Set the code', code: 1, why: 'Every key is added to what you typed so far. The # key checks it.' }],
    code: `#include <Keypad.h>
#include <Servo.h>

const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte rowPins[ROWS] = {9, 8, 7, 6};
byte colPins[COLS] = {5, 4, 3, 2};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

Servo bolt;
const String secret = "1234";
String typed = "";

void setup() {
  Serial.begin(9600);
  bolt.attach(10);
  bolt.write(0);
  Serial.println("Type 1234, then #");
}

void loop() {
  char key = keypad.getKey();
  if (!key) return;
  if (key == '#') {
    if (typed == secret) {
      Serial.println("Open!");
      bolt.write(90);
    } else {
      Serial.println("Wrong code");
      bolt.write(0);
    }
    typed = "";
  } else if (key == '*') {
    typed = "";
    bolt.write(0);
    Serial.println("Locked");
  } else {
    typed += key;
    Serial.print("*");
  }
}
`, tries: ['Change the secret code.', 'Lock it again by itself after 5 seconds.', 'Allow only three wrong tries.']
  },
  {
    id: 'plant', title: 'Self-watering plant', about: 'A sensor decides when a pump runs.', steps: [
      { t: 'Measure the soil', p: [['S', 'soil', 0, 0, 0, null, 10, 28]], w: ['U:5V-S:VCC', 'U:GND1-S:GND', 'U:A0-S:AO'], why: 'Wet soil gives a lower voltage than dry soil.' },
      { t: 'Add the relay', p: [['K', 'relay', 0, 0, 0, null, 29, 28]], w: [V5, GNDLOW, 'K:VCC-bp3', 'K:GND-bn4', 'U:D7-K:IN'], why: 'A relay is a switch that the Uno can flip. It keeps the pump’s power away from the Uno.' },
      { t: 'Connect the pump', p: [['V', 'bat', 0, 0, 0, 6, 53, 31], ['M', 'motor', 0, 0, 0, null, 42, 31]], w: ['V:+-K:COM', 'K:NO-M:+', 'M:−-V:−'], why: 'The motor stands in for a water pump. It only runs while the relay joins COM to NO.' },
      { t: 'Water when dry', code: 1, why: 'Two limits, not one, stop the pump from switching on and off all the time.' }],
    code: `const int soil = A0, pump = 7;

void setup() {
  Serial.begin(9600);
  digitalWrite(pump, HIGH);  // this relay is off when its pin is HIGH
  pinMode(pump, OUTPUT);
}

void loop() {
  int wet = map(analogRead(soil), 604, 286, 0, 100);
  if (wet < 30) digitalWrite(pump, LOW);   // dry: pump on
  if (wet > 60) digitalWrite(pump, HIGH);  // wet: pump off
  Serial.println(wet);
  delay(300);
}
`, tries: ['Click the sensor and move Moisture below 30%.', 'Add a warning light for very dry soil.', 'Let the pump run for at most 5 seconds.']
  },
  {
    id: 'clock', title: 'Digital clock', about: 'Shows the real time, even after a power cut.', steps: [
      { t: 'Add the display', p: [['D', 'tm', 0, 0, 0, null, 10, 28]], w: ['U:5V-D:VCC', 'U:GND1-D:GND', 'U:D2-D:CLK', 'U:D3-D:DIO'], why: 'Its chip lights the 32 segments, so the Uno needs only two pins.' },
      { t: 'Add the clock', p: [['C', 'rtc', 0, 0, 0, null, 30, 28]], w: [V5, GNDLOW, 'C:VCC-bp4', 'C:GND-bn5', 'U:A5-C:SCL', 'U:A4-C:SDA'], why: 'It has its own battery, so it keeps counting when the Uno is off.' },
      { t: 'Show the time', code: 1, why: 'Hours × 100 + minutes puts the hours in the first two digits.' }],
    code: `#include <Wire.h>
#include <RTClib.h>
#include <TM1637Display.h>

RTC_DS3231 rtc;
TM1637Display display(2, 3);

void setup() {
  rtc.begin();
  display.setBrightness(5);
}

void loop() {
  DateTime now = rtc.now();
  int time = now.hour() * 100 + now.minute();
  // the colon blinks once a second
  byte colon = now.second() % 2 ? 0b01000000 : 0;
  display.showNumberDecEx(time, colon, true);
  delay(100);
}
`, tries: ['Use now.twelveHour() instead of now.hour().', 'Show minutes and seconds.', 'Add a buzzer that beeps every hour.']
  },
  {
    id: 'phone', title: 'Lights from your phone', about: 'Send letters over Bluetooth to switch two lights.', steps: [
      { t: 'Add two lights', p: [...cell('1', 5, 'red').p, ...cell('2', 11, 'green').p], w: ['L1:−-bn7', 'L2:−-bn13', GNDLOW, 'U:D9-a5', 'U:D10-a11'], why: 'The same two lights as before. Only the way you control them is new.' },
      { t: 'Connect the Bluetooth module', p: [['T', 'bt', 0, 0, 0, null, 14, 28]], w: ['U:5V-T:VCC', 'U:GND1-T:GND', 'U:D2-T:TXD', 'U:D3-T:RXD'], why: 'TX talks and RX listens, so the wires cross: TXD of the module goes to the pin where the Uno listens.' },
      { t: 'Listen for letters', code: 1, why: 'Every letter from the phone arrives as one character. The sketch decides what it means.' }],
    code: `#include <SoftwareSerial.h>

SoftwareSerial phone(2, 3);  // the Uno's RX, then its TX
const int red = 9, green = 10;

void setup() {
  phone.begin(9600);
  pinMode(red, OUTPUT);
  pinMode(green, OUTPUT);
}

void loop() {
  if (!phone.available()) return;
  char c = phone.read();
  if (c == 'r') {
    digitalWrite(red, !digitalRead(red));
    phone.println("red changed");
  }
  if (c == 'g') {
    digitalWrite(green, !digitalRead(green));
    phone.println("green changed");
  }
  if (c == '0') {
    digitalWrite(red, LOW);
    digitalWrite(green, LOW);
    phone.println("all off");
  }
}
`, tries: ['Power on, click the module, type r and press Send.', 'Make the letter b blink both lights.', 'Send a temperature back to the phone.']
  },
  {
    id: 'card', title: 'Card lock', about: 'Only the right card opens the door.', steps: [
      { t: 'Connect the card reader', p: [['C', 'rfid', 0, 0, 0, null, 6, 28]], w: ['U:3V3-C:3.3V', 'U:GND1-C:GND', 'U:D9-C:RST', 'U:D10-C:SDA', 'U:D11-C:MOSI', 'U:D12-C:MISO', 'U:D13-C:SCK'], why: 'This reader runs on 3.3 V. D11, D12 and D13 are the fast SPI pins of the Uno.' },
      { t: 'Add the bolt', p: [['M', 'servo', 0, 0, 0, null, 31, 29]], w: [V5, GNDLOW, 'M:V+-bp4', 'M:GND-bn3', 'U:D3-M:SIG'], why: 'The servo turns the bolt: 0° is locked and 90° is open.' },
      { t: 'Choose the card', code: 1, why: 'Every card has its own number. The sketch compares it with the one that may come in.' }],
    code: `#include <SPI.h>
#include <MFRC522.h>
#include <Servo.h>

MFRC522 reader(10, 9);
Servo bolt;
const String friendly = "BD31152B";  // the blue tag

void setup() {
  Serial.begin(9600);
  SPI.begin();
  reader.PCD_Init();
  bolt.attach(3);
  bolt.write(0);
  Serial.println("Hold a card near the reader");
}

void loop() {
  if (!reader.PICC_IsNewCardPresent() || !reader.PICC_ReadCardSerial()) return;
  String id = "";
  for (byte i = 0; i < reader.uid.size; i++) {
    if (reader.uid.uidByte[i] < 16) id += "0";
    id += String(reader.uid.uidByte[i], HEX);
  }
  id.toUpperCase();
  Serial.println(id);
  if (id == friendly) {
    bolt.write(90);
    delay(2000);
    bolt.write(0);
  }
  reader.PICC_HaltA();
}
`, tries: ['Click the reader and choose the white card. What happens?', 'Let both cards in.', 'Count how many times each card was used.']
  },
  {
    id: 'logger', title: 'Temperature logger', about: 'Saves a reading every second, like a small weather station.', steps: [
      { t: 'Add the probe', p: [['T', 'ds18', 0, 0, 0, null, 9, 28]], w: ['U:5V-T:VCC', 'U:GND1-T:GND', 'U:D2-T:DATA'], why: 'One data wire is enough, because every probe has its own address.' },
      { t: 'Add the SD card', p: [['K', 'sd', 0, 0, 0, null, 29, 28]], w: [V5, GNDLOW, 'K:VCC-bp4', 'K:GND-bn3', 'U:D10-K:CS', 'U:D11-K:MOSI', 'U:D12-K:MISO', 'U:D13-K:SCK'], why: 'The card keeps its files when the power is off.' },
      { t: 'Save the readings', code: 1, why: 'Commas between the values make a CSV file, which opens in any spreadsheet.' }],
    code: `#include <SPI.h>
#include <SD.h>
#include <OneWire.h>
#include <DallasTemperature.h>

OneWire wire(2);
DallasTemperature probe(&wire);

void setup() {
  Serial.begin(9600);
  probe.begin();
  if (!SD.begin(10)) Serial.println("Can't find the SD card");
}

void loop() {
  probe.requestTemperatures();
  float t = probe.getTempCByIndex(0);
  File file = SD.open("temp.csv", FILE_WRITE);
  if (file) {
    file.print(millis() / 1000);
    file.print(",");
    file.println(t);
    file.close();
  }
  Serial.println(t);
  delay(1000);
}
`, tries: ['Click the SD card and press See files.', 'Save only when the temperature changes.', 'Add the time from a clock module.']
  }
];

/* Faults to find. `broken` changes the finished project. The goal is the working circuit. */
const FAULTS = [
  { id: 'f1', of: 'blink', title: 'The dark LED', story: 'The code runs, but the LED never lights.', hint: 'Which way round does an LED go?', broken: { p: { L1: { r: 2, x: 34 } }, cut: ['L1:−-bn5'], w: ['L1:+-bn5'] } },
  { id: 'f2', of: 'button', title: 'The lazy button', story: 'Pressing the button does nothing.', hint: 'Measure Ω across the two button wires while you press it. Which legs are always joined?', broken: { cut: ['j22-bn22'], w: ['j20-bn20'] } },
  { id: 'f3', of: 'night', title: 'Always night', story: 'The lamp stays on, even in bright light.', hint: 'Measure the voltage at A0. Does it change when you move the Light slider?', broken: { cut: ['tp20-a20'] } },
  { id: 'f4', of: 'dimmer', title: 'Barely glowing', story: 'The knob works, but the light is always weak.', hint: 'Click each resistor and check its value.', broken: { p: { R1: { v: 47000 } } } },
  { id: 'f5', of: 'traffic', title: 'Mixed-up lights', story: 'Yellow comes on when it should be green.', hint: 'Follow each wire from the Uno. Hover over a pin to light up its path.', broken: { cut: ['U:D9-a9', 'U:D8-a14'], w: ['U:D9-a14', 'U:D8-a9'] } },
  { id: 'f6', of: 'blink', title: 'The wrong pin', story: 'The wiring is perfect this time.', hint: 'Compare the pin number in the code with the pin on the board.', broken: { code: ['ledPin = 9', 'ledPin = 8'] }, fix: 'code' },
  { id: 'f7', of: 'timer', title: 'The stuck timer', story: 'The 555 turns its light on once and never blinks.', hint: 'A 555 blinker needs TRIG and THR joined. Are they?', broken: { cut: ['d12-g11'] } },
  { id: 'f8', of: 'motor', title: 'The still fan', story: 'The code runs, but the fan never spins.', hint: 'Measure the voltage at the transistor’s three legs. Is E really at GND?', broken: { cut: ['b20-tn20'], w: ['b20-tp20'] } },
  { id: 'f9', of: 'acdc', title: 'The noisy supply', story: 'The LED flickers, and the scope shows bumps on the 5 V line.', hint: 'Look at the wave before and after the capacitor.', broken: { p: { C: { v: 10 } } } }
];

/* ---------- Building circuits from the data ---------- */
const BASES = { uno: [UNO, BB], bat5: [{ id: 'V', t: 'bat', x: 15, y: 11, v: 5 }, BB], bat9: [{ id: 'V', t: 'bat', x: 15, y: 11, v: 9 }, BB], tr: [{ id: 'T', t: 'tr', x: 5, y: 9 }, BB] };
const mkPart = ([id, t, c, row, r = 0, v, x, y]) => { const p = newPart(t, x ?? BB.x + c, y ?? BB.y + ROWY[row], id); p.r = r; if (v !== undefined && v !== null) p.v = v; return p };
const ends = w => { const i = w.indexOf('-', w.startsWith('M:−') || w.startsWith('V:−') ? 1 : 0), m = w.match(/^((?:\w+:)?[^-]+)-(.+)$/); return [m[1], m[2]].map(k => k.includes(':') ? k : 'B:' + k) };
/* The project after n steps, as a circuit */
function buildProject(pj, n = pj.steps.length) {
  const parts = BASES[pj.base || 'uno'].map(b => Object.assign(newPart(b.t, b.x, b.y, b.id), b.v ? { v: b.v } : {})); let wires = [];
  pj.steps.slice(0, n).forEach(s => { if (s.cut) wires = wires.filter(w => !s.cut.includes(w)); (s.p || []).forEach(p => parts.push(mkPart(p))); wires.push(...(s.w || [])) });
  return { parts, wires: wires.map((w, i) => { const [a, b] = ends(w); return { id: 'w' + (i + 1), a, b, s: i } }), n: 60, sig: wires.length };
}
function buildFault(f) {
  const pj = PROJECTS.find(p => p.id === f.of), b = f.broken, c = buildProject(pj), same = (w, s) => { const [x, y] = ends(s); return w.a === x && w.b === y };
  for (const [id, ch] of Object.entries(b.p || {})) Object.assign(c.parts.find(p => p.id === id), ch); if (b.cut) c.wires = c.wires.filter(w => !b.cut.some(s => same(w, s))); (b.w || []).forEach((s, i) => { const [x, y] = ends(s); c.wires.push({ id: 'x' + i, a: x, b: y, s: 20 + i }) });
  c.code = pj.code ? b.code ? pj.code.replace(b.code[0], b.code[1]) : pj.code : undefined; return c;
}

/* ---------- Is this circuit connected like the example? Returns a map from example part ids to the student's, or null. ---------- */
function matches(ref, strict) {
  const rf = connect(new Set(), ref.parts, ref.wires), uf = connect(new Set()), rp = ref.parts.filter(p => p.t !== 'bb'), used = new Map();
  for (const p of rp) for (const [n] of DEF[p.t].pins) { const k = rf(p.id + ':' + n); if (DEF[p.t].joints?.some(j => j[1] === n)) continue; used.set(k, (used.get(k) || 0) + 1) }
  const map = new Map(), fwd = new Map(), back = new Map(), taken = new Set(), order = [...rp].sort((a, b) => kind(a.t).length - kind(b.t).length);
  const colours = new Set(rp.filter(p => p.t === 'led').map(p => p.v)).size > 1;
  const closeTo = (a, b) => a.t === 'led' ? !colours || a.v === b.v : a.t === 'ic' ? a.v === b.v : typeof a.v !== 'number' || a.t === 'bat' ? true : b.v / a.v < (strict ? 2.6 : 5) && a.v / b.v < (strict ? 2.6 : 5);
  const swaps = p => { const s = SWAP[p.t]; if (!s) return [n => n]; const m = {}; s.forEach(([a, b]) => { m[a] = b; m[b] = a }); return [n => n, n => m[n] || n] };
  /* Another board than the one in the example is fine. Its bus pins may have other names */
  const nets1 = new Map(); for (const p of rp) if (!DEF[p.t].brain) for (const [n] of DEF[p.t].pins) if (/^(SDA|SCL|MOSI|MISO|SCK)$/.test(n) && (n !== 'SDA' || !DEF[p.t].spi)) nets1.set(rf(p.id + ':' + n), n);
  const onOther = (r, u) => n => { const w = nets1.get(rf(r.id + ':' + n)), m = mcuOf(u), i = w === 'SDA' ? m.sda : w === 'SCL' ? m.scl : m.spi[['MOSI', 'MISO', 'SCK'].indexOf(w)]; return m.io[i] || n };
  const tryPart = i => {
    if (i === order.length) return true; const r = order[i];
    for (const u of DEF[r.t].brain ? boards() : kind(r.t)) {
      if (taken.has(u.id) || !closeTo(r, u)) continue;
      for (const sw of u.t !== r.t ? [onOther(r, u)] : swaps(r)) {
        const added = []; let ok = true;
        for (const [n] of DEF[r.t].pins) { const a = rf(r.id + ':' + n); if ((used.get(a) || 0) < 2) continue; const b = uf(u.id + ':' + sw(n)); if (fwd.has(a) ? fwd.get(a) !== b : back.has(b)) { ok = false; break } if (!fwd.has(a)) { fwd.set(a, b); back.set(b, a); added.push([a, b]) } }
        if (ok) { taken.add(u.id); map.set(r.id, [u.id, sw]); if (tryPart(i + 1)) return true; taken.delete(u.id); map.delete(r.id) } for (const [a, b] of added) { fwd.delete(a); back.delete(b) }
      }
    } return false;
  };
  return tryPart(0) ? map : null;
}
/* Written instructions for one step, from its data */
function stepText(pj, i) {
  const s = pj.steps[i], now = buildProject(pj, i + 1), pins = pinIndex(now.parts), hole = new Map([...pins.values()].filter(q => q.p.t === 'bb').map(q => [q.x + ',' + q.y, q.n])), out = [];
  const end = k => { const q = pins.get(k); return q ? q.p.t === 'bb' ? nice(q) : q.p.t === 'uno' ? 'Uno ' + nice(q).replace(' (PWM)', '') : nice(q) : k };
  (s.cut || []).forEach(w => { const [a, b] = ends(w); out.push(`Delete the wire from <b>${end(a)}</b> to the <b>${end(b)}</b>.`) });
  (s.p || []).forEach(([id]) => { const p = now.parts.find(q => q.id === id), d = DEF[p.t], nm = `<b>${d.name}</b>${d.vals ? ` (${valueOf(p)})` : ''}`; if (d.big) return out.push(`Add the ${nm}.`); const l = pinsOf(p).map(q => [q.n, hole.get(q.x + ',' + q.y)]).filter(x => x[1]); out.push(`Add ${/^[AEIOULN]/.test(d.name) && !/^Lo|^Li|^Un/.test(d.name) ? 'an' : 'a'} ${nm}: ` + (['res', 'load', 'ldr'].includes(p.t) ? `<b>${l[0][1]}</b> to <b>${l[1][1]}</b>` : p.t === 'btn' ? `across the middle gap, corners at <b>${l[0][1]}</b> and <b>${l[3][1]}</b>` : p.t === 'ic' || p.t === 'ne555' ? `across the middle gap, pin 1 at <b>${l[0][1]}</b>` : p.t === 'seg' ? `top left leg at <b>${l[0][1]}</b>, bottom left leg at <b>${l[5][1]}</b>` : p.t === 'dio' ? `from <b>${l[0][1]}</b> to <b>${l[1][1]}</b>, stripe at ${l[1][1]}` : l.map(([n, h]) => `${n} in <b>${h}</b>`).join(', ')) + '.') });
  (s.w || []).forEach(w => { const [a, b] = ends(w); out.push(`Wire <b>${end(a)}</b> to <b>${end(b)}</b>.`) });
  return out;
}
