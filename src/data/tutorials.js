export const TUTORIAL_CATEGORIES = [
  'Electronics Fundamentals',
  'Arduino',
  'ESP32',
  'Robotics',
  'IoT',
  'Component Guides',
  'Troubleshooting',
];

export const tutorials = [
  {
    slug: 'getting-started-with-ultrasonic-sensor-arduino',
    title: 'Measuring Distance with HC-SR04 Ultrasonic Sensor & Arduino Nano',
    category: 'Arduino',
    author: 'Hashan Projects Engineering',
    publishedAt: '2026-12-22',
    readTime: '6 min read',
    summary:
      'Wire an ultrasonic distance sensor to an Arduino Nano and print real-time centimetre readings over Serial Monitor.',
    steps: [
      'Connect VCC on the Ultrasonic Sensor to 5V on the Arduino Nano and GND to GND.',
      'Wire TRIG to digital pin D9 and ECHO to digital pin D10 using Male-to-Female jumper wires.',
      'Upload the pulseIn() timing sketch below and open the Serial Monitor at 9600 baud.',
    ],
    code: `const int trigPin = 9;
const int echoPin = 10;

void setup() {
  Serial.begin(9600);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH);
  float distanceCm = duration * 0.034 / 2.0;
  Serial.println(distanceCm);
  delay(250);
}`,
    componentSlugs: ['arduino-nano-board', 'ultra-sonic-sensor', 'bread-board', 'male-to-female'],
  },
  {
    slug: 'esp32-dht11-iot-monitoring',
    title: 'ESP32 Temperature & Humidity Readout with DHT11 & OLED',
    category: 'ESP32',
    author: 'Hashan Projects Engineering',
    publishedAt: '2026-12-22',
    readTime: '7 min read',
    summary:
      'Build a compact environmental monitor by pairing an ESP32 development board with a DHT11 sensor and I2C OLED display.',
    steps: [
      'Power the DHT11 module from 3.3V and GND on the ESP32, and connect DATA to GPIO 4.',
      'Connect the OLED Display SDA to GPIO 21 and SCL to GPIO 22.',
      'Install the DHT sensor library and Adafruit SSD1306 library in Arduino IDE before uploading.',
    ],
    code: `#include <DHT.h>
#define DHTPIN 4
#define DHTTYPE DHT11
DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
}

void loop() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  Serial.print("Temp: "); Serial.print(t);
  Serial.print(" C | Humidity: "); Serial.println(h);
  delay(2000);
}`,
    componentSlugs: ['esp32', 'dht-11-sensor', 'oled-display', 'bread-board'],
  },
  {
    slug: 'smart-plant-watering-relay-guide',
    title: 'Controlling a DC Water Pump Safely Using a 5V Relay Module',
    category: 'IoT',
    author: 'Hashan Projects Engineering',
    publishedAt: '2026-12-22',
    readTime: '5 min read',
    summary:
      'Learn why microcontrollers need a relay or transistor stage to switch a water pump and how to wire the soil moisture loop.',
    steps: [
      'Connect the Soil Moisture Sensor analog output (A0) to A0 on NodeMCU.',
      'Connect the 5V Relay IN pin to digital pin D1, VCC to 5V/VIN, and GND to GND.',
      'Wire the Water Pump positive lead through the Relay COM and NO terminals to an external power supply.',
    ],
    code: `const int moisturePin = A0;
const int relayPin = D1;

void setup() {
  pinMode(relayPin, OUTPUT);
  digitalWrite(relayPin, HIGH); // Relay off (active-low modules)
}

void loop() {
  int val = analogRead(moisturePin);
  digitalWrite(relayPin, val > 700 ? LOW : HIGH);
  delay(1000);
}`,
    componentSlugs: ['node-mcu', 'soil-moisture-sensor', '5v-relay', 'water-pump'],
  },
  {
    slug: 'l298n-motor-driver-wiring-basics',
    title: 'Driving Two DC BO Motors with an L298N Motor Driver',
    category: 'Robotics',
    author: 'Hashan Projects Engineering',
    publishedAt: '2026-12-22',
    readTime: '6 min read',
    summary:
      'Connect dual BO motors and a battery pack to an L298N H-bridge driver for differential robot steering.',
    steps: [
      'Connect your battery pack positive to +12V on the L298N and negative to GND (share GND with the microcontroller).',
      'Attach Left and Right BO Motors to OUT1/OUT2 and OUT3/OUT4 screw terminals.',
      'Drive IN1–IN4 from Arduino digital pins to control forward, reverse, and turning.',
    ],
    code: `// Forward motion example
digitalWrite(2, HIGH);
digitalWrite(3, LOW);
digitalWrite(4, HIGH);
digitalWrite(5, LOW);`,
    componentSlugs: ['l298n-module', 'bo-motor', '4-chasse-vehicle-set', '18650-battery'],
  },
];
