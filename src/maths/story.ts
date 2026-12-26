import type { Thing } from './types';

export interface Story {
  things: readonly Thing[];
  holders: readonly (readonly [holder: string, item: string])[];
  share: string;
  trip: { riders: string; need: string; ride: string };
  pack: { who: string; items: string; box: string };
  dearer: string;
  cheaper: string;
  recipe: { what: string; unit: string; first: string; second: string };
  two: { first: string; second: string; items: string };
  depth: { who: string; unit: 'm' | '°C'; up: string; down: string; ask: string; zero: string; high?: string };
  finders: { who: string; items: string };
  bag: string;
  goods: readonly (readonly [name: string, low: number, high: number])[];
  plots: readonly string[];
}

export const STORIES: readonly Story[] = [
  {
    things: ['flower', 'apple'], holders: [['nest', 'egg'], ['basket', 'apple'], ['row', 'carrot']], share: 'strawberries',
    trip: { riders: 'lambs', need: 'need a ride to the farm show', ride: 'cart' }, pack: { who: 'farmer', items: 'apples', box: 'crate' },
    dearer: 'watering can', cheaper: 'garden bench', recipe: { what: 'A flower mix', unit: 'scoop', first: 'daisy seed', second: 'poppy seed' },
    two: { first: 'Red', second: 'yellow', items: 'tulips' }, depth: { who: 'A mole', unit: 'm', up: 'climbs', down: 'digs down', ask: 'What is its new depth?', zero: 'the grass', high: 'It pops right out of its hill!' },
    finders: { who: 'farmers', items: 'eggs' }, bag: 'beads', goods: [['kite', 3, 9], ['plant pot', 2, 6], ['straw hat', 4, 9], ['jar of honey', 3, 8]], plots: ['garden', 'field', 'vegetable patch', 'chicken run'],
  },
  {
    things: ['shell', 'star', 'fish', 'apple', 'flower'], holders: [['plate', 'bun'], ['nest', 'egg'], ['boat', 'cat'], ['bag', 'pearl']], share: 'pearls',
    trip: { riders: 'people', need: 'need to cross the bay', ride: 'boat' }, pack: { who: 'baker', items: 'buns', box: 'bag' },
    dearer: 'diving lamp', cheaper: 'brass telescope', recipe: { what: 'A potion', unit: 'drop', first: 'moonwater', second: 'fern oil' },
    two: { first: 'Gold', second: 'silver', items: 'coins' }, depth: { who: 'A submarine', unit: 'm', up: 'rises', down: 'sinks', ask: 'What is its new depth?', zero: 'the sea surface', high: 'It can jump out of the water!' },
    finders: { who: 'divers', items: 'shells' }, bag: 'gems', goods: [['kite', 3, 9], ['bucket', 2, 6], ['sun hat', 4, 9], ['toy boat', 5, 9], ['shell necklace', 2, 8]], plots: ['garden', 'raft', 'pool', 'deck'],
  },
  {
    things: ['acorn', 'apple', 'flower'], holders: [['tree', 'owl'], ['log', 'mushroom'], ['nest', 'egg']], share: 'acorns',
    trip: { riders: 'squirrels', need: 'need to cross the stream', ride: 'log boat' }, pack: { who: 'squirrel', items: 'nuts', box: 'pouch' },
    dearer: 'lantern', cheaper: 'camping tent', recipe: { what: 'A bird mix', unit: 'cup', first: 'sunflower seed', second: 'barley' },
    two: { first: 'Brown', second: 'white', items: 'mushrooms' }, depth: { who: 'A badger', unit: 'm', up: 'climbs', down: 'digs down', ask: 'What is its new depth?', zero: 'the forest floor', high: 'It climbs right out of its den!' },
    finders: { who: 'rabbits', items: 'berries' }, bag: 'leaves', goods: [['torch', 4, 9], ['bird box', 5, 9], ['whistle', 2, 5], ['picnic rug', 5, 9]], plots: ['clearing', 'log cabin', 'mushroom patch', 'wooden deck'],
  },
  {
    things: ['snowflake', 'star'], holders: [['sledge', 'penguin'], ['snowman', 'button'], ['tray', 'scone']], share: 'snowballs',
    trip: { riders: 'skiers', need: 'need to get up the mountain', ride: 'ski lift' }, pack: { who: 'cook', items: 'scones', box: 'tin' },
    dearer: 'warm coat', cheaper: 'wooden sledge', recipe: { what: 'A hot chocolate', unit: 'spoon', first: 'cocoa', second: 'milk powder' },
    two: { first: 'Blue', second: 'white', items: 'scarves' }, depth: { who: 'The mountain air', unit: '°C', up: 'warms up by', down: 'cools down by', ask: 'What is the new temperature?', zero: 'freezing point' },
    finders: { who: 'climbers', items: 'crystals' }, bag: 'mittens', goods: [['woolly hat', 4, 9], ['hot chocolate', 2, 5], ['pair of gloves', 4, 9], ['sledge rope', 3, 7]], plots: ['snowfield', 'cabin', 'skating rink', 'campsite'],
  },
  {
    things: ['planet', 'star', 'moon'], holders: [['rocket', 'robot'], ['moon', 'crater'], ['box', 'space rock']], share: 'moon rocks',
    trip: { riders: 'astronauts', need: 'need to fly to the space station', ride: 'rocket' }, pack: { who: 'robot', items: 'bolts', box: 'box' },
    dearer: 'space helmet', cheaper: 'star map', recipe: { what: 'A rocket fuel', unit: 'can', first: 'stardust', second: 'moon oil' },
    two: { first: 'Red', second: 'blue', items: 'planets' }, depth: { who: 'A moon rover', unit: 'm', up: 'climbs', down: 'rolls down', ask: 'How high is it now?', zero: 'the edge of the crater' },
    finders: { who: 'astronauts', items: 'moon rocks' }, bag: 'buttons', goods: [['toy robot', 5, 9], ['rocket badge', 2, 5], ['star map', 3, 8], ['moon lamp', 6, 9]], plots: ['launch pad', 'moon base', 'solar panel', 'landing strip'],
  },
  {
    things: ['banana', 'flower', 'fish'], holders: [['monkey', 'banana'], ['branch', 'parrot'], ['vine', 'flower']], share: 'bananas',
    trip: { riders: 'explorers', need: 'need to cross the river', ride: 'canoe' }, pack: { who: 'monkey', items: 'coconuts', box: 'net' },
    dearer: 'rope ladder', cheaper: 'pair of binoculars', recipe: { what: 'A jungle juice', unit: 'cup', first: 'mango juice', second: 'coconut water' },
    two: { first: 'Green', second: 'red', items: 'parrots' }, depth: { who: 'A crocodile', unit: 'm', up: 'swims up', down: 'dives', ask: 'What is its new depth?', zero: 'the top of the river', high: 'It leaps right out of the river!' },
    finders: { who: 'monkeys', items: 'bananas' }, bag: 'feathers', goods: [['rope', 3, 8], ['mango smoothie', 3, 7], ['parrot badge', 2, 5], ['bug jar', 2, 6]], plots: ['temple floor', 'tree house', 'river raft', 'clearing'],
  },
  {
    things: ['cactus', 'star'], holders: [['camel', 'bag'], ['tent', 'rug'], ['palm tree', 'date']], share: 'dates',
    trip: { riders: 'travellers', need: 'need to cross the desert', ride: 'truck' }, pack: { who: 'trader', items: 'lamps', box: 'chest' },
    dearer: 'woven rug', cheaper: 'golden lamp', recipe: { what: 'A spice mix', unit: 'spoon', first: 'saffron', second: 'ginger' },
    two: { first: 'Gold', second: 'clay', items: 'pots' }, depth: { who: 'The night air', unit: '°C', up: 'warms up by', down: 'cools down by', ask: 'What is the new temperature?', zero: 'freezing point' },
    finders: { who: 'diggers', items: 'old coins' }, bag: 'tiles', goods: [['bag of dates', 3, 8], ['clay pot', 4, 9], ['sun hat', 4, 9], ['brass bell', 5, 9]], plots: ['market square', 'tent', 'stone floor', 'sand pit'],
  },
  {
    things: ['sweet', 'star'], holders: [['jar', 'sweet'], ['cake', 'cherry'], ['bag', 'toffee']], share: 'sweets',
    trip: { riders: 'gingerbread people', need: 'need to cross the chocolate river', ride: 'wafer boat' }, pack: { who: 'sweet maker', items: 'fudge squares', box: 'box' },
    dearer: 'chocolate cake', cheaper: 'giant lollipop', recipe: { what: 'A fudge', unit: 'cup', first: 'cream', second: 'sugar' },
    two: { first: 'Pink', second: 'yellow', items: 'lollipops' }, depth: { who: 'A gummy fish', unit: 'm', up: 'floats up', down: 'sinks', ask: 'What is its new depth?', zero: 'the top of the chocolate river', high: 'It jumps right out of the chocolate!' },
    finders: { who: 'bakers', items: 'cherries' }, bag: 'jelly beans', goods: [['bag of fudge', 3, 8], ['toffee apple', 2, 5], ['candy cane', 2, 4], ['box of chocolates', 6, 9]], plots: ['chocolate bar', 'tray of fudge', 'wafer raft', 'sugar garden'],
  },
  {
    things: ['gem', 'star'], holders: [['dragon', 'gem'], ['cave', 'crystal'], ['bucket', 'hot rock']], share: 'rubies',
    trip: { riders: 'scientists', need: 'need to get down the volcano', ride: 'cable car' }, pack: { who: 'dragon', items: 'rubies', box: 'chest' },
    dearer: 'fireproof suit', cheaper: 'heat camera', recipe: { what: 'A cooling mix', unit: 'bucket', first: 'ice', second: 'sea water' },
    two: { first: 'Red', second: 'black', items: 'rocks' }, depth: { who: 'A digging robot', unit: 'm', up: 'climbs', down: 'drills down', ask: 'What is its new depth?', zero: 'the ground', high: 'It is out of the hole!' },
    finders: { who: 'explorers', items: 'fossils' }, bag: 'rocks', goods: [['hard hat', 5, 9], ['lava lamp', 6, 9], ['rock hammer', 4, 9], ['dragon badge', 2, 5]], plots: ['lava pool', 'rock garden', 'landing pad', 'stone bridge'],
  },
  {
    things: ['gem', 'shell'], holders: [['cave', 'bat'], ['chest', 'gem'], ['ring', 'jewel']], share: 'crystals',
    trip: { riders: 'miners', need: 'need to go down to the caves', ride: 'mine cart' }, pack: { who: 'miner', items: 'crystals', box: 'bag' },
    dearer: 'head torch', cheaper: 'silver ring', recipe: { what: 'A crystal mix', unit: 'spoon', first: 'blue salt', second: 'warm water' },
    two: { first: 'Purple', second: 'clear', items: 'crystals' }, depth: { who: 'A cave diver', unit: 'm', up: 'swims up', down: 'dives down', ask: 'What is the new depth?', zero: 'the top of the cave lake' },
    finders: { who: 'miners', items: 'gems' }, bag: 'crystals', goods: [['torch', 4, 9], ['gem bracelet', 5, 9], ['geode', 3, 8], ['cave map', 2, 6]], plots: ['cave floor', 'crystal pool', 'mirror wall', 'stage'],
  },
  {
    things: ['cloud', 'star'], holders: [['cloud', 'bird'], ['balloon', 'basket'], ['kite', 'ribbon']], share: 'balloons',
    trip: { riders: 'cloud sheep', need: 'need to fly to the palace', ride: 'balloon' }, pack: { who: 'cloud baker', items: 'puffs', box: 'tub' },
    dearer: 'wind chime', cheaper: 'silk kite', recipe: { what: 'A cloud mix', unit: 'puff', first: 'mist', second: 'sunshine' },
    two: { first: 'White', second: 'pink', items: 'clouds' }, depth: { who: 'The high air', unit: '°C', up: 'warms up by', down: 'cools down by', ask: 'What is the new temperature?', zero: 'freezing point' },
    finders: { who: 'pilots', items: 'feathers' }, bag: 'balloons', goods: [['kite', 3, 9], ['paper plane', 2, 4], ['wind chime', 5, 9], ['feather quill', 3, 7]], plots: ['cloud garden', 'landing strip', 'palace floor', 'rain pool'],
  },
  {
    things: ['fish', 'shell', 'star'], holders: [['shipwreck', 'chest'], ['reef', 'crab'], ['chest', 'coin']], share: 'gold coins',
    trip: { riders: 'pirates', need: 'need to row to the shore', ride: 'rowing boat' }, pack: { who: 'pirate', items: 'pearls', box: 'chest' },
    dearer: 'ship’s lantern', cheaper: 'brass compass', recipe: { what: 'A sea soup', unit: 'cup', first: 'kelp', second: 'salt water' },
    two: { first: 'Orange', second: 'blue', items: 'fish' }, depth: { who: 'A whale', unit: 'm', up: 'swims up', down: 'dives', ask: 'What is its new depth?', zero: 'the top of the sea', high: 'It leaps right out of the sea!' },
    finders: { who: 'pirates', items: 'pearls' }, bag: 'pearls', goods: [['snorkel', 5, 9], ['pirate flag', 3, 8], ['treasure map', 2, 6], ['fishing net', 4, 9]], plots: ['ship’s deck', 'coral garden', 'sail', 'fishing net'],
  },
  {
    things: ['flower', 'star', 'moon'], holders: [['toadstool', 'fairy door'], ['rose', 'petal'], ['lantern', 'firefly']], share: 'petals',
    trip: { riders: 'fairies', need: 'need to fly to the ball', ride: 'dragonfly' }, pack: { who: 'fairy', items: 'petals', box: 'pouch' },
    dearer: 'silver wand', cheaper: 'petal dress', recipe: { what: 'A fairy dust', unit: 'pinch', first: 'glitter', second: 'pollen' },
    two: { first: 'Pink', second: 'white', items: 'roses' }, depth: { who: 'A frog', unit: 'm', up: 'swims up', down: 'dives', ask: 'What is its new depth?', zero: 'the top of the pond', high: 'It hops onto a lily pad!' },
    finders: { who: 'fairies', items: 'dewdrops' }, bag: 'ribbons', goods: [['tiny lantern', 3, 8], ['flower crown', 4, 9], ['wand', 5, 9], ['bag of fairy dust', 2, 6]], plots: ['rose garden', 'lily pond', 'dance floor', 'toadstool patch'],
  },
  {
    things: ['moon', 'star', 'cloud'], holders: [['bed', 'teddy'], ['pillow', 'dream'], ['mobile', 'star']], share: 'stars',
    trip: { riders: 'teddies', need: 'need to sail to the moon', ride: 'moon boat' }, pack: { who: 'dream maker', items: 'stars', box: 'jar' },
    dearer: 'night light', cheaper: 'cosy blanket', recipe: { what: 'A dream mix', unit: 'spoon', first: 'stardust', second: 'moonlight' },
    two: { first: 'Happy', second: 'silly', items: 'dreams' }, depth: { who: 'The night air', unit: '°C', up: 'warms up by', down: 'cools down by', ask: 'What is the new temperature?', zero: 'freezing point' },
    finders: { who: 'sleepy cats', items: 'fallen stars' }, bag: 'buttons', goods: [['teddy', 5, 9], ['story book', 4, 9], ['music box', 6, 9], ['pair of slippers', 3, 8]], plots: ['blanket', 'bedroom floor', 'moon garden', 'stage'],
  },
  {
    things: ['sweet', 'gem', 'star', 'flower'], holders: [['rainbow', 'ribbon'], ['pot', 'gold coin'], ['paintbox', 'colour']], share: 'gold coins',
    trip: { riders: 'unicorns', need: 'need to get over the rainbow', ride: 'cloud coach' }, pack: { who: 'painter', items: 'paint pots', box: 'box' },
    dearer: 'crystal prism', cheaper: 'rainbow kite', recipe: { what: 'A green paint', unit: 'drop', first: 'blue', second: 'yellow' },
    two: { first: 'Gold', second: 'silver', items: 'horseshoes' }, depth: { who: 'A rainbow fish', unit: 'm', up: 'swims up', down: 'dives', ask: 'What is its new depth?', zero: 'the top of the lake', high: 'It leaps over the rainbow!' },
    finders: { who: 'unicorns', items: 'gold coins' }, bag: 'ribbons', goods: [['paintbox', 5, 9], ['rainbow scarf', 4, 9], ['pot of glitter', 2, 6], ['spinning top', 3, 7]], plots: ['painting', 'rainbow path', 'stage', 'garden'],
  },
];

export const PLAIN_STORY = STORIES[1]!;
export const storyFor = (place: number): Story => STORIES[Math.max(0, Math.min(STORIES.length - 1, place - 1))]!;
