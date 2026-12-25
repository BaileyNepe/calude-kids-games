import type { Level, Question } from './types';

type Idea = string | readonly (readonly [when: RegExp, say: string])[];

export const IDEAS: Record<string, readonly [Idea, Idea, Idea]> = {
  count: [
    'Touch each thing once, and say one number each time. The last number you say is how many there are.',
    'When a box of ten is full, you don’t have to count it. Just say ten, then keep counting.',
    'Numbers go in order, like houses on a street. After means one more, and before means one less.',
  ],
  bonds: [
    'Some numbers go together to make 5. The empty boxes show you how many are missing.',
    'Every number has a partner that makes 10. The empty boxes show you which one it is.',
    [
      [/100/, 'Making 100 is just like making 10, but with tens. 6 and 4 make 10, so 60 and 40 make 100.'],
      [/20/, 'To make 20, stop at 10 on the way. Then it is only 10 more.'],
    ],
  ],
  sums: [
    [
      [/\+/, 'Adding means putting together. Start with the first number and count on.'],
      [/-/, 'Taking away means some of them go. Count the ones that are left.'],
    ],
    [
      [/\+/, 'Ten is a good place to stop. Fill up to 10 first, then add what is left.'],
      [/-/, 'Go back to 10 first, then take away the rest. It is easy to take away from 10.'],
    ],
    'Jump to the nearest ten first. From there, the rest is easy.',
  ],
  place: [
    'We put things into tens so they are quick to count. Long blocks are tens and little blocks are ones.',
    [
      [/worth/, 'It matters where a digit sits. A 4 in the ones place is just 4, but in the tens place it means 40.'],
      [/order/, 'To see which number is bigger, look at the tens first. Only check the ones if the tens match.'],
    ],
    'Adding 10 only changes the tens. Adding 100 only changes the hundreds.',
  ],
  skip: [
    'Look at how far it is from one number to the next. Every jump is the same size, so just jump again.',
    'Find the size of one jump, then do it again. Watch out, because some patterns go down!',
    'Take one number away from the next one to find the jump. Then add the jump to the last number.',
  ],
  groups: [
    [
      [/Double/, 'Double means two lots of the same number. Add the number to itself.'],
      [/groups/, 'When every group is the same size, you can count in jumps. Make one jump for each group.'],
    ],
    [
      [/Share/, 'Sharing means everyone gets the same. Count in jumps until you have used them all up.'],
      [/How many/, 'When every group is the same size, you can count in jumps. Make one jump for each group.'],
      [/×/, 'The × sign means lots of. So 3 × 5 is 3 lots of 5, and you can count it in jumps.'],
    ],
    [
      [/÷|Share/, 'Dividing is times backwards. Ask yourself what you times by to get there.'],
      [/×/, 'If you forget a times sum, count up in jumps. Make one jump for each lot.'],
    ],
  ],
  'two-digit': [
    'When you add or take away tens, only the tens change. The ones stay just as they are.',
    'Split the second number into tens and ones. Do the tens first, then the ones.',
    'Split the second number and do the tens first. The ones might take you past a ten, and that’s fine.',
  ],
  'add-sub': [
    'A big sum is just a few small ones. Split the second number, then do the biggest part first.',
    'If a number is close to a whole one, use the whole one instead. Then fix the little bit at the end.',
    'Keep tenths with tenths and hundredths with hundredths. Using a whole number nearby makes it easier, and you fix the little bit after.',
  ],
  times: [
    'You don’t have to know them all. Start from one you do know, like 5 times, then add the rest.',
    'Split the big number into tens and ones. Times each part, then add them together.',
    [
      [/\./, 'Do the sum as if there were no decimal points. Then put them back: tenths times tenths makes hundredths.'],
      [/./, 'Split one of the numbers into tens and ones. Times by each part, then add them together.'],
    ],
  ],
  divide: [
    'Every dividing sum is a times sum with a gap in it. Find the number that fills the gap.',
    'Things don’t always share out evenly. Do the dividing, then think about what the left-over ones mean.',
    'If you times both numbers by the same amount, the answer stays the same. Use that to get rid of the decimal.',
  ],
  decimals: [
    'The decimal point keeps the whole ones apart from the bits. After it come tenths, then hundredths.',
    'A longer decimal isn’t always a bigger one. Line them up and compare the tenths first.',
    'To round, look at the next digit along. If it is 5 or more, go up. If it is less than 5, stay.',
  ],
  estimate: [
    'Halfway is the best place to start on a number line. Find it, then decide which side you need.',
    'Cut each whole into equal parts in your mind. The bottom of the fraction tells you how many parts.',
    'Round each number to the nearest ten first, and the sum gets much easier. You only need to be close.',
  ],
  negatives: [
    'Numbers keep going below zero. The further down you go, the bigger the number after the minus sign.',
    'Think of a minus number as money you owe. Owing more leaves you with less, and owing less leaves you with more.',
    'A negative times a negative is positive. A negative times a positive is negative.',
  ],
  operations: [
    'Times and divide come before add and take away. It doesn’t matter which one is written first.',
    'Always do the brackets first. After that it’s times, then add or take away.',
    'Do powers first, then times, then add. Take it one step at a time.',
  ],
  powers: [
    'Squaring a number means timesing it by itself. It’s called squaring because you can draw it as a square.',
    [
      [/√/, 'A square root undoes a square. Ask yourself what number times itself gets you there.'],
      [/./, 'Cubing uses a number three times: times itself, then times itself again. Picture a solid cube.'],
    ],
    [
      [/√/, 'Not every square root is a whole number. Find the square numbers on each side, and your root is in between.'],
      [/./, 'In a right-angled triangle, square the two short sides and add them. That gives you the longest side squared.'],
    ],
  ],
  halves: [
    'Half means two groups that are exactly the same size. Share things out one at a time so it’s fair.',
    'Halves, thirds and quarters are all fair shares. A half is 2 groups, a third is 3 and a quarter is 4.',
    'The bottom of a fraction counts all the parts. The top counts only the ones you want.',
  ],
  equivalent: [
    'Equal fractions are the same amount, cut into different pieces. Whatever you times the bottom by, times the top by it too.',
    'A half is a handy test. First sort the fractions into less than a half and more than a half.',
    'Whole ones can be cut into pieces too. Count the pieces in the whole ones, then add the extra pieces.',
  ],
  'fraction-of': [
    'The bottom number tells you how many equal parts to share into. The top number tells you how many parts to keep.',
    'Find one part first, by dividing by the bottom number. Then take as many parts as the top number says.',
    'This one works backwards. Use the top number to find one part, then build the whole thing.',
  ],
  'fraction-sums': [
    'When the pieces are the same size, you can just count them. The bottom number stays the same.',
    'You can only add or take away pieces that are the same size. Give both fractions the same bottom number first.',
    [
      [/÷/, 'Dividing by a fraction is the same as timesing by its flip. Turn the second fraction upside down.'],
      [/×/, 'To times fractions, go straight across. Times the tops together, then the bottoms together.'],
    ],
  ],
  percent: [
    'Per cent means out of a hundred. 50% is a half, 25% is a quarter and 10% is one tenth.',
    'You can build a tricky percentage out of easy ones. Start from 10%, 25% or 50%.',
    'Work out how much the price changes first. Then add it on or take it off to get the new price.',
  ],
  ratio: [
    'A potion only works if everything in it grows by the same number of times. Find that number and use it on both.',
    'Add up all the parts first, then work out what one part is worth. After that it’s just timesing.',
    'Look at how many parts there are between them. That tells you what one part is worth.',
  ],
  sequences: [
    'Look at the gaps between the numbers. If the gaps stay the same, it is adding. If they keep growing, try timesing.',
    'To go a long way along a pattern, count the jumps and not the numbers. There is always one jump fewer.',
    'The size of the jump goes in front of the n. Then check it with the first number, to see what to add or take away.',
  ],
  equations: [
    [
      [/^\d+x/, 'A number stuck to a letter means times. To undo times, divide both sides.'],
      [/./, 'An equation is like a set of scales. Do the same to both sides and it stays level.'],
    ],
    'Undo things one at a time. Deal with the adding or taking away first, then the times.',
    'Get all the x’s on one side first. Take the smaller lot of x’s away from both sides.',
  ],
  expressions: [
    'A letter is just standing in for a number. Swap it for the number, and remember that 3n means 3 times n.',
    'You can only join things that are the same kind. Put the x’s with the x’s and the y’s with the y’s.',
    'The number outside a bracket times everything inside it, not just the first part.',
  ],
  graphs: [
    'Go along first, then up or down. A minus sign means go left or go down.',
    'The rule is like a machine. Put x in, follow the steps, and y comes out.',
    'The gradient tells you how steep a line is. It’s how far the line goes up for every 1 along.',
  ],
  shapes: [
    'Count the straight sides to find a shape’s name. If there are no straight sides, it is round.',
    'Put a finger where you start, so you know when to stop. Then count all the way round.',
    'Solid shapes are ones you can pick up. Look for flat faces, curved faces and points.',
  ],
  area: [
    [
      [/squares/, 'Count one row, then see how many rows there are. It’s quicker than counting every square.'],
      [/./, 'Imagine walking all the way round the edge. Opposite sides match, so you walk each length twice.'],
    ],
    [
      [/area/, 'Area is how much space is inside. Long times wide counts all the squares in one go.'],
      [/./, 'Perimeter is the walk around the edge. Add one long side and one short side, then double it.'],
    ],
    [
      [/corner/, 'Pretend the missing corner is still there. Find the whole area, then take the corner away.'],
      [/right-angled/, 'A right-angled triangle is half of a rectangle. Find the area of the rectangle, then halve it.'],
      [/./, 'Area is long times wide. If you know the area and one side, divide to find the other side.'],
    ],
  ],
  angles: [
    'A straight line is half a turn, and that’s 180°. The two angles have to share it.',
    [
      [/isosceles/, 'The three angles in a triangle always make 180°. Take away the top one, then share what’s left equally.'],
      [/./, 'The three angles in a triangle always make 180°. Add the two you know, then see what’s left.'],
    ],
    'Walk all the way round any shape and you turn 360°. In a regular shape, every corner turns by the same amount.',
  ],
  clock: [
    'The short hand shows the hour. If the long hand points straight up it’s o’clock, and straight down is half past.',
    'If the long hand is on the right side, we say past. If it’s on the left side, we say to, because the next hour is coming.',
    'Each big number on the clock is 5 minutes. Read the short hand first, then count in fives for the long hand.',
  ],
  money: [
    'Look at the number on each coin. Start with the biggest one, then add the others one at a time.',
    'Put the coins in order with the biggest first. Then you only have little jumps left at the end.',
    'To find your change, count up from the price. Go to the next dollar first, then on to what you paid.',
  ],
  data: [
    'The mean is the fair share. Put everything in one pile, then share it out equally.',
    'Work backwards from the mean. It tells you what all the numbers have to add up to.',
    'Probability is how many you want, out of how many there are. Count everything in the bag for the bottom number.',
  ],
  detective: [
    'Check one line at a time, starting from the top. Stop at the first line that’s wrong.',
    'Both sides must be treated the same way at every step. Look for the line where that didn’t happen.',
    'Check the brackets first, because the number outside times everything inside. Then look at what was joined together.',
  ],
};

export function ideaFor({ skill, level, prompt }: { skill: string; level: Level; prompt: Question['prompt'] }): string {
  const idea = IDEAS[skill]?.[level - 1];
  const say = typeof idea === 'string' ? idea : idea?.find(([when]) => when.test(prompt))?.[1];
  if (!say) throw new Error(`No idea for ${skill} ${level}: ${prompt}`);
  return say;
}
