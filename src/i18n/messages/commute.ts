import { defineMessages } from '../types'

export const commute = defineMessages(
  {
    title: 'Local Commute',
    routeFinder: {
      heading: 'Route Finder',
      from: 'From',
      to: 'To',
      defaultFrom: 'Dumlog, Talisay City',
      defaultTo: "Magellan's Cross",
      findRoute: 'Find Route',
    },
    suggestedRoute: {
      heading: 'Suggested Route',
      subheading: 'Sample route from Dumlog · fares are estimates',
      travelTime: 'Travel Time',
      travelTimeValue: '45 min',
      totalFare: 'Total Fare',
      totalFareValue: '₱25.00',
      walking: 'Walking',
      walkingValue: '650 m',
      steps: {
        highwayTitle: 'Walk to the highway',
        highwayBody: '250 m · about 4 min to the jeepney stop on the national highway.',
        jeepneyTitle: 'Ride a jeepney to Colon',
        jeepneyBody: 'About 35 min. Say "Lugar lang!" (Stop here!) when you reach Colon Street.',
        walkToDestination: (destination: string) => `Walk to ${destination}`,
        destinationBody: '400 m · about 6 min on foot from Colon.',
      },
    },
    modes: {
      heading: 'Modes of Transport',
      bestForTrip: 'Best for this trip',
      jeepney: {
        name: 'Jeepney',
        fare: '₱25.00 / pax',
        body: 'The cheapest ride into the city. Look for one signed Colon and pay as you sit down.',
      },
      tricycle: {
        name: 'Tricycle',
        fare: '₱20.00 / pax',
        body: 'The standard local commute. You can find them waiting near the Dumlog Barangay Hall or main intersections.',
      },
      ebike: {
        name: 'E-Bike / E-Trike',
        fare: '₱15.00 min',
        body: 'Cheaper and quieter. Good for short hops if you catch one passing by your street.',
      },
      taxi: {
        name: 'Taxi / Grab',
        fare: '₱180.00 - ₱220.00',
        body: "Direct to the gate. Best if you're with a group or kids, or carrying bags.",
      },
    },
    tips: {
      heading: 'Daily Tips',
      subheading: 'Commute like a local',
      barya: {
        phrase: '"Barya"',
        meaning: 'Small change',
        body: "Carry coins and ₱20 bills. Drivers often can't break a ₱500 note.",
      },
      lugar: {
        phrase: '"Lugar lang!"',
        meaning: 'Stop here!',
        body: 'Say it clearly, or tap the roof, when you want the jeepney to stop.',
      },
      plete: {
        phrase: '"Pila plete?"',
        meaning: 'How much is the fare?',
        body: 'Ask before you hop on a tricycle so the fare is agreed up front.',
      },
    },
  },
  {
    title: 'Lokal nga Sakay',
    routeFinder: {
      heading: 'Pangita sa Ruta',
      from: 'Gikan sa',
      to: 'Padulong sa',
      defaultFrom: 'Dumlog, Talisay City',
      defaultTo: "Magellan's Cross",
      findRoute: 'Pangitaa ang Ruta',
    },
    suggestedRoute: {
      heading: 'Gisugyot nga Ruta',
      subheading: 'Pananglitan nga ruta gikan sa Dumlog · banabana ra ang plete',
      travelTime: 'Oras sa Biyahe',
      travelTimeValue: '45 min',
      totalFare: 'Tibuok Plete',
      totalFareValue: '₱25.00',
      walking: 'Paglakaw',
      walkingValue: '650 m',
      steps: {
        highwayTitle: 'Lakaw padulong sa highway',
        highwayBody: '250 m · mga 4 min padulong sa hunonganan sa jeepney sa national highway.',
        jeepneyTitle: 'Sakay og jeepney padulong sa Colon',
        jeepneyBody: 'Mga 35 min. Isulti ang "Lugar lang!" (Hunong diri!) pag-abot nimo sa Colon Street.',
        walkToDestination: (destination: string) => `Lakaw padulong sa ${destination}`,
        destinationBody: '400 m · mga 6 min nga lakaw gikan sa Colon.',
      },
    },
    modes: {
      heading: 'Mga Sakyanan',
      bestForTrip: 'Pinakamaayo niini nga biyahe',
      jeepney: {
        name: 'Jeepney',
        fare: '₱25.00 / pax',
        body: 'Ang pinakabarato nga sakay pasulod sa siyudad. Pangitaa ang naay karatula nga Colon ug bayad inig lingkod nimo.',
      },
      tricycle: {
        name: 'Tricycle',
        fare: '₱20.00 / pax',
        body: 'Ang kasagarang lokal nga sakyanan. Makita nimo sila nga naghulat duol sa Dumlog Barangay Hall o sa mga dagkong eskina.',
      },
      ebike: {
        name: 'E-Bike / E-Trike',
        fare: '₱15.00 min',
        body: 'Mas barato ug mas hilom. Maayo para sa duol nga biyahe kon makatayming ka og moagi sa inyong dalan.',
      },
      taxi: {
        name: 'Taxi / Grab',
        fare: '₱180.00 - ₱220.00',
        body: 'Diretso sa ganghaan. Pinakamaayo kon kuyog nimo ang grupo o mga bata, o kon daghan og dala.',
      },
    },
    tips: {
      heading: 'Adlaw-adlaw nga Pahimangno',
      subheading: 'Sakay sama sa taga-dinhi',
      barya: {
        phrase: '"Barya"',
        meaning: 'Sinsilyo',
        body: 'Pagdala og sinsilyo ug ₱20 nga papel. Kasagaran walay ikasukli ang drayber sa ₱500.',
      },
      lugar: {
        phrase: '"Lugar lang!"',
        meaning: 'Hunong diri!',
        body: 'Isulti kini og klaro, o tuktoka ang atop, kon gusto na nimo mohunong ang jeepney.',
      },
      plete: {
        phrase: '"Pila plete?"',
        meaning: 'Tagpila ang plete?',
        body: 'Pangutana una sa dili pa mosakay og tricycle aron magkasinabot na daan sa plete.',
      },
    },
  },
)
