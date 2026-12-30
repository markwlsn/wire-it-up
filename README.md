# WireItUp

**Wire it up. Code it. Watch it work.**

WireItUp is a free, open source way to learn electronics on your own. Build circuits, write Arduino code, break things safely and see what happens, without buying any hardware.

**No paywalls. No ads. No account needed.** Everything runs in your browser.

## Try it

Go to [wire-it-up.wrio-byte.workers.dev](https://wire-it-up.wrio-byte.workers.dev), or download this repository and open `index.html` in a browser. There is nothing to install or build. The 3D view needs an internet connection the first time, because it loads Three.js.

## What you can do

- **Keep projects.** Your start page shows every project with a picture, your progress in each subject, and what to learn next. Each project keeps its wiring, code, schematic, PCB and notes, and saves by itself. Back up all of them to one file.
- **Choose your Arduino.** 21 boards, from the Uno R3 and the Mega 2560 to the Nano ESP32, each with its own pins, voltage and limits. Change the board of a finished project, and the wires and the code stay. See [the list](#arduino-boards).
- **Build.** 170 parts and modules, with wires that find their own neat path. Drag parts smoothly with their wires attached, draw a box to select several, and copy, paste or duplicate them. Slide any wire by hand to line it up, or leave its end loose on the mat and carry on later.
- **Make your own parts.** Pack a finished circuit into one chip and use it again, or describe a missing sensor or gate with a few sliders and formulas. On a PCB, a packed chip opens up into its real parts.
- **Try any module in one click.** *Example* wires a sensor, display or motor to your board and loads a working sketch for it.
- **Code.** Write Arduino sketches and run them on a simulated board, with a serial monitor and plotter. Mistakes are explained in plain words.
- **Use any Arduino library.** Switch a board to *Real compiler*, and the real Arduino compiler turns your sketch into a program that runs on a simulated chip. This works for the Uno, Nano, Pro Mini and Mega. See [below](#any-arduino-library).
- **Debug.** Go through your code one line at a time and watch the variables. The whole circuit waits with it, so you can measure at any line. Click a line number to stop there.
- **Use two boards.** Put up to four boards in one circuit, each with its own code and serial monitor. They can talk over plain wires, serial, I2C and nRF24 radio.
- **Experiment.** 93 ready-made experiments for circuits, electronics, logic design, computer organization, microcontrollers and communications, from Ohm’s law to an FM receiver and a 4-bit computer you can program. Each one opens wired and running, and shows what you measure next to what theory predicts.
- **Measure.** Multimeter, two-channel oscilloscope with X-Y mode, spectrum, frequency sweep (Bode plot), I-V curve tracer, logic analyzer, and moving dots that show the current.
- **Check before you build.** *Will it work when built?* tries 100 copies of your circuit with slightly different parts, counts how many still do the job, and names the part that matters most.
- **Save your results.** Any graph as a picture or a spreadsheet file, and the circuit as a picture for your report.
- **Understand.** Warnings for shorts, backwards parts, missing resistors, overloaded pins, unpowered modules, and 5 V on the pins of a 3.3 V board.
- **Learn.** 20 step-by-step projects that check your wiring, 9 find-the-fault challenges, and calculators.
- **Schematic.** Drawn from your wiring automatically.
- **PCB.** Automatic placement and routing for a 2-layer factory board or a 1-layer home-etched board. A circuit with a board the size of an Uno or a Mega becomes a shield. Saves Gerber files and a printable etching sheet.
- **3D.** Watch your circuit being assembled piece by piece, running live. Every part is modelled in Blender, and the free camera lets you fly anywhere and go right up to a part.

## Parts

| | |
|---|---|
| Boards | 21 Arduino boards, listed [below](#arduino-boards), and a breadboard |
| Basics | LED, resistor, electrolytic and ceramic capacitor, inductor, light bulb |
| Diodes and transistors | Diodes (1N4007, 1N4148, Schottky, germanium), Zener, bridge rectifier, NPN, PNP, power NPN and PNP, MOSFETs (N and P), JFET, unijunction transistor, SCR, TRIAC, optocoupler |
| Controls | Button, slide switch, potentiometer, joystick, 4x4 keypad, rotary encoder, touch sensor, tilt switch, DIP switch, logic switches, clock module |
| Sensors | Light, TMP36 and DS18B20 temperature, DHT11 and DHT22 humidity, BH1750 light meter, HC-SR04 and VL53L0X distance, PIR motion, soil moisture, water level, MQ-2 gas, flame, sound, infrared obstacle, line, pressure pad, MPU-6050 motion, BMP280 air pressure, HX711 weight, heartbeat, magnet, reed switch, TCS3200 color, vibration, ACS712 current, voltage, thermistor, photodiode, phototransistor |
| Displays | RGB LED, 7-segment digit, 4-digit TM1637, 16x2 LCD (I2C or 16 pins), SSD1306 OLED, 8x8 LED matrix (MAX7219), traffic light, NeoPixel strip and ring, LED bar, logic lights, laser |
| Wireless and storage | RC522 card reader, infrared remote, HC-05 Bluetooth with a phone, NEO-6M GPS, nRF24L01 radio, SD card, 24LC256 memory |
| Motors and sound | Servo, DC motor, 28BYJ-48 stepper, NEMA 17 stepper with A4988, L298N, L293D and ULN2003 drivers, MOSFET switch, relay modules with 1 and 4 channels, bare 5 V relay, water pump, solenoid lock, vibration motor, speaker, two buzzers |
| Power and signals | Battery, dual lab supply, signal generator, solar panel, transformers (one with a center tap), regulators (78xx, 79xx, LM317, 3.3 V), fuse, load resistor |
| Logic chips | Gates (7400, 7402, 7404, 7408, 7410, 7411, 7414, 7420, 7421, 7427, 7432, 7486, 7266), 74138 decoder, 74148 encoder, 74151 and 74157 multiplexers, 7447 and CD4511 digit drivers, 74283 adder, 7485 comparator, 74181 ALU, 7474 and 7476 flip-flops, 7490, 7493, 74161, 74192, 74193 and CD4017 counters, 74164, 74165, 74173, 74194 and 74595 registers, 16 × 4 RAM, 28C16 ROM |
| Other chips | 555 timer, DS3231 clock, op-amps (LM741, LM358, TL072, LM324), LM393 comparator, LM386 audio amplifier, AD633 multiplier, CD4066 analog switch, CD4046 phase-locked loop, MCP3008 analog input, MCP4725 analog output, level converter for 3.3 V and 5 V |

## Arduino boards

| Board | Pins work at | Real compiler |
|---|---|---|
| Uno R3, Nano, Pro Mini, Mega 2560 | 5 V | Yes |
| Leonardo, Micro, Nano Every, Uno WiFi Rev2 | 5 V | Not yet |
| Uno R4 Minima, Uno R4 WiFi, Nano R4 | 5 V | Not yet |
| Zero, Due, Giga R1 WiFi, Uno Q | 3.3 V | Not yet |
| Nano 33 IoT, Nano 33 BLE, Nano RP2040 Connect, Nano ESP32 | 3.3 V | Not yet |
| MKR Zero, MKR WiFi 1010 | 3.3 V | Not yet |

*Built in* runs sketches on all of them. Pin numbers, PWM pins, interrupts, serial ports, analog resolution, the size of an `int` and the most a pin can give come from Arduino's own board files and datasheets. The grid of lights on the Uno R4 WiFi works. Wi-Fi, Bluetooth, and the sensors, microphones and card slots that some boards have on them aren't simulated.

## Any Arduino library

A sketch can run in two ways. *Built in* works at once, explains mistakes in plain words and has the debugger. *Real compiler* works with every library for the Uno, Nano, Pro Mini and Mega, because the board runs the same program as a real one, instruction by instruction. The modules then answer with their real signals: I2C, SPI, serial, one-wire, infrared and pulses.

The compiler can't run in a browser, so there are two ways to get a program:

- **The WireItUp helper**, a small free program for Windows, macOS and Linux. Download it from the [latest release](https://github.com/markwlsn/wire-it-up/releases/latest), open it, and press *Run code* in WireItUp. The first time, it downloads the official [Arduino CLI](https://github.com/arduino/arduino-cli) and the compiler. You can also find and install libraries from WireItUp. They go into the same folder that the Arduino IDE uses.
- **The Arduino IDE.** Choose *Sketch*, then *Export Compiled Binary*, and open the `.ino.hex` file in WireItUp.

The helper only listens to your own computer, and only answers the WireItUp page with a secret key that it makes the first time. It isn't signed, so Windows and macOS warn about it. Its source is in [`helper/`](helper), and `helper/build.sh` builds it.

Not simulated with *Real compiler*: a board that is an I2C slave, SoftwareSerial between two boards, and the debugger.

## Good to know

- **The built-in simulator was written for this project.** It covers the C++ that beginner sketches use, with the number sizes of your board, plus Serial and these libraries: Servo, Stepper, AccelStepper, LiquidCrystal, LiquidCrystal_I2C, Adafruit_SSD1306, TM1637Display, LedControl, Adafruit_NeoPixel, Keypad, Encoder, DHT, OneWire, DallasTemperature, Adafruit_MPU6050, MPU6050, Adafruit_BMP280, HX711, MFRC522, IRremote, SoftwareSerial, TinyGPS++, SD, RTClib, RF24, BH1750, VL53L0X, Adafruit_VL53L0X, Adafruit_MCP4725, Adafruit_MCP3008, Arduino_LED_Matrix, Wire, SPI and EEPROM. `SPI.transfer()` moves the real pins. The other libraries act on the module directly, so your wiring has to be right, but the real signals are not simulated. Wire knows the full memory chip, light meter and analog output, and the main registers of the clock and motion sensor. For classes, other libraries and direct register access, use the real compiler.
- **Values are estimates.** Diodes and transistors follow the standard textbook equations with typical values, so a real part can differ. Op-amps are treated as infinitely fast. Signals above about 5 kHz run in slow motion, because every wave is worked out. Always check a real circuit before you power it.
- **Check a PCB before you order or etch it.** Open the Gerber files in a viewer and compare the footprints with your real parts.
- **Never build or open the 220 V side of a power supply without a qualified person.** To try the AC project for real, start from a ready-made low-voltage AC adapter.

## How the code is organised

Plain JavaScript, with no build step. The part pictures and 3D models are already made, so you only need Blender to change how a part looks.

| File | What it does |
|---|---|
| `js/parts.js` | Every basic part: pins, values and sliders |
| `js/boards.js` | Every Arduino board: its pins, and all that the simulator has to know about it |
| `js/pick.js` | Choosing a board, and changing it in a finished project |
| `js/modules.js`, `js/modules2.js`, `js/modules3.js` | Plug-in modules. Each entry holds everything about one module: pins, electrical behaviour, markings, 3D motion and its example |
| `js/components.js` | Transistors, op-amps, regulators, supplies and other electrical parts, in the same format |
| `js/chips.js` | Logic chips with their test boards, signal chips and drivers |
| `js/devices.js` | The equations behind diodes, transistors and MOSFETs |
| `js/looks.js` | How parts look: their picture, plus markings and live details drawn on top |
| `models/` | Python scripts that model every part in Blender |
| `img/`, `js/pictures.js`, `js/models.js`, `js/mesh/` | Pictures and 3D meshes made by `models/build.py`. Don't edit these by hand |
| `js/core.js` | Connections and the wire router |
| `js/engine.js` | The circuit simulator: nodal analysis with Newton’s method and a time step that adapts to the signal |
| `js/instruments.js` | Spectrum, frequency sweep and I-V curves |
| `js/labs.js` | Experiments, written as net lists. `js/layouts.js` is made from it by `tools/layout.js` |
| `js/arduino.js` | Reads and runs Arduino sketches |
| `js/libs.js`, `js/wire.js` | Arduino libraries for the modules, and for I2C and SPI |
| `js/chip.js`, `js/avr8js.js` | Runs compiled sketches on a simulated ATmega328P or ATmega2560, and joins its pins to the circuit |
| `js/signals.js` | The modules as they really talk, for compiled sketches |
| `js/compiler.js` | The panel for the real compiler, and its link to the helper |
| `helper/` | The helper, written in Go: a small server on the learner’s own computer around the Arduino CLI |
| `js/learn.js` | Projects and challenges, written as data |
| `js/schematic.js`, `js/pcb.js`, `js/view3d.js` | The other views |
| `js/tools.js` | Calculators |
| `js/home.js` | The start page, saved projects, progress and backups |
| `js/own.js`, `js/maker.js` | Parts that people make: packed circuits, parts described by formulas, and the window for making them |
| `js/real.js` | The 100-copies check, and saving graphs, readings and pictures |
| `js/debugger.js` | The code debugger’s panel. The stopping itself is in `js/arduino.js` |
| `js/edit.js` | Selecting, dragging, wiring, moving the view, and all the motion |
| `js/app.js` | Running, checking and the side panels |
| `test/` | Tests. The circuit answers are compared with hand-calculated ones |

**To add a module:** add one entry to `js/modules.js` and one model to `models/parts_comm.py`. The top of `modules.js` explains each field. If it needs an Arduino library, add that to `libs.js` or `wire.js`.

**To add an Arduino board:** add an entry to `BOARDS` in `js/boards.js`, whose top explains each field, and a model with its light positions to `models/parts_boards.py`. `node test/family.js` checks it.

**To add an experiment:** write its parts, connections and readings in `js/labs.js`, then run `node tools/layout.js your-id`. That places the parts on the breadboard and draws the wires.

**To add a basic part:** add it to `DEF` in `parts.js`, give it a look in `looks.js`, a Blender model in `models/`, its behaviour in `engine.js`, a symbol in `schematic.js` and an entry in `view3d.js`. **To add a project:** add its parts, wires and code to `PROJECTS` in `learn.js`. The written steps and the wiring checks are made for you.

### Running the tests

With Node.js installed:

```
node test/engine.js    # the simulator against theory
node test/chips.js     # every logic chip against its datasheet
node test/modules.js   # modules, drivers and buses, with real sketches
node test/family.js    # every Arduino board
node test/labs.js      # every experiment
node test/debug.js     # stepping through sketches
node test/own.js       # packed circuits and described parts
node test/boards.js    # boards talking to each other
node test/chip.js      # a compiled program on the simulated chip
node test/real.js      # the 100-copies check against theory
node test/names.js     # no two scripts declare the same name
```

`test/compiled` has sketches that use the real Arduino libraries. Compile them and give the folder with the `.hex` files to `node test/chip.js folder` to check the modules against those libraries. GitHub does this after every change, and tries the helper on Windows, macOS and Linux.

### Changing the 3D models

You don't need the Blender app. The scripts use Blender's Python package, which needs Python 3.13:

```
python3.13 -m venv env
env/bin/pip install bpy pillow
env/bin/python models/build.py led     # build one part
env/bin/python models/build.py         # build everything, about 70 minutes
```

## Roadmap

- [ ] Draw the schematic first, then send it to the breadboard or the PCB
- [ ] PCB tools: draw tracks by hand, a rule check that explains each mistake, and a parts list to buy from
- [ ] Guided lessons from zero, with quick quizzes, and helpers for truth tables, K-maps and binary numbers
- [ ] Use it without internet, installed like an app
- [ ] Upload to a real board
- [ ] Move the circuit engine and routers to Rust (WebAssembly)
- [ ] Wi-Fi, and ESP32 and ESP8266 boards from other makers
- [ ] Real compiler for the other Arduino boards
- [ ] More modules: MP3 player, fingerprint reader, servo driver, and a Wi-Fi module
- [ ] Filipino and other languages

## Contributing

Everyone is welcome. Bug reports, project ideas and new parts all help. Please open an issue before starting a large change.

## License

GNU Affero General Public License v3.0. You can use, study, change and share WireItUp. If you distribute a modified version or run one as an online service, you must share its source code too.

Compiled sketches run on [AVR8js](https://github.com/wokwi/avr8js) by Uri Shaked (MIT license). The 3D view uses [Three.js](https://threejs.org) (MIT license). The letters on the LCD and OLED come from [oled-font-5x7](https://www.npmjs.com/package/oled-font-5x7) (MIT license). The text is set in IBM Plex Sans (SIL Open Font License). The part models were made for this project. Arduino and the names of its boards are trademarks of Arduino. WireItUp uses them to say which board a part stands for. It is an independent project and is not affiliated with Arduino.
