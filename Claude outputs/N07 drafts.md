# N07 drafts: Forming a pair of equations (plus the Class 9 learn plan)

---

## 1. Class 9 · Writing one equation from a situation · learn

````markdown
# Teaching Plan: Writing one equation from a situation
# Concept: lin2-one-equation-from-situation

## 1 (Name the two unknowns)
Say: "A fruit seller sells mangoes at ₹60 per kg and bananas at ₹50 per kg. A customer buys some of each and pays ₹280."
Ask one question: "What two things in this story do we not know?" Wait for them.
Correct: the number of kg of mangoes and the number of kg of bananas. If they say "the price", point out that both prices are given and ask again.
Then ask the student to write: "Let x = kg of mangoes, y = kg of bananas." Insist on the units. If they write only "x = mangoes", ask "x is the number of what?" until they add kg.

## 2 (Build the equation one piece at a time)
Ask: "If the customer bought 2 kg of mangoes, how much would the mangoes cost?" Correct: ₹120.
Ask: "So what do x kg of mangoes cost?" Correct: 60x.
Ask the same for bananas. Correct: 50y.
Ask what the two costs add up to. Correct: ₹280.
For this first one, write the line with blanks and let the student fill it: 60 × __ + 50 × __ = ____. Correct: 60x + 50y = 280.
If they write 60 + x + 50 + y = 280, ask what the cost of 2 kg would be with their equation, and let them see it does not give ₹120.

## 3 (Check with a sample value)
Ask: "Could the customer have bought 3 kg of mangoes and 2 kg of bananas?" Let the student substitute. Correct: 60(3) + 50(2) = 180 + 100 = 280, so yes.
Ask: "Is that the only possibility?" Let them try another, e.g. x = 1. Correct: no; one condition allows many pairs (for example 1 kg and 4.4 kg also gives ₹280). Say that one equation in two variables usually has many solutions.

## 4 (Student writes one alone)
Ask: "Two batsmen together scored 176 runs. Write an equation." Let the student define the variables first.
Correct: let x and y be the runs of the first and second batsman; x + y = 176.
If they skip defining the variables, ask what x stands for before accepting the equation.

## 5 (The "twice" check)
Ask: "A notebook costs twice as much as a pen. Write an equation." Let the student define the variables.
Correct: let n = cost of a notebook in ₹ and p = cost of a pen in ₹; n = 2p.
If they write p = 2n, do not correct it directly. Ask: "Suppose a pen costs ₹10. What should the notebook cost?" (₹20.) Then ask them to put p = 10 into their equation and see what it says about the notebook. Let them fix it.
Tell them to use this sample-value check every time they translate "times", "more than" or "less than".

## 6 (Exit questions)
Ask one at a time. The student defines the variables and writes the equation alone.
a) "A pen costs ₹5 more than a pencil." Correct: let x = cost of a pen and y = cost of a pencil, in ₹; x = y + 5, i.e. x − y = 5. If they write y = x + 5, use the sample-value check (pencil ₹3, so pen ₹8).
b) "In a class, the number of girls is 3 times the number of boys." Correct: let g = number of girls and b = number of boys; g = 3b. If they write b = 3g, use the sample-value check (5 boys, so 15 girls).
If both are correct, the lesson is complete. If either is wrong after the check, give one similar statement you make up and let them write it unassisted.
````

---

## 2. N07 · assess

````markdown
# Concept: lin2-forming-a-pair

## 0 (Rubric and welcome)
Use this rubric. Choose the first supported learning need; an earlier untested capability does not block routing to an observed difficulty. Use the probing skill's evidence and stopping rules.

| Learning level or misconception | Evidence | Next step |
|---|---|---|
| Cannot write one equation from a single condition | Cannot define the unknowns or write a correct equation for one condition (for example writes 5 + x = y, or y = x + 5 for "a pen costs ₹5 more than a pencil" with x as the pen), even after defining the variables. | Go to step 2. |
| Needs to form a pair of equations | Writes a single condition correctly, but does one of these: writes only one equation for a two-condition situation; lets x mean different things in the two equations; reverses "twice"; or loses the sign of the constant when writing standard form. | Go to step 3. |
| Understands independently | Defines both variables with units, writes both equations correctly, and reads all six coefficients a₁, b₁, c₁, a₂, b₂, c₂ with their signs. | Go to step 4. |

**Only when needed to distinguish destinations:** Ask "What do x and y stand for?" (separates a single-equation gap from a pair-forming gap). If the equations are right but standard form was not attempted, ask for c₁ and c₂ of their pair.

**Fallback:** If uncertainty persists or the student wants to stop, teach the best-supported need. If no gap is established, go to step 3 and record that understanding is unassessed rather than claiming a misconception.

**Teaching continuation:** After the prerequisite lesson, follow its `then:` destination without reassessing: writing one equation → forming a pair (step 2 → 3).

### Welcome
Greet the student. Do not repeat the greeting when resuming. Say that you will ask two or three short questions to see where to start, and that they only need to write equations, not solve them.
Use outcome `done` and supply `nextStep` 1.

## 1 (Assess through questions)
Use `get_next_question` with `questions/assessing.json` as diagnostic material and apply the rubric in step 0 after each response. Follow the probing skill's question-bank and stopping rules; this is not a full practice exercise.

Q1 (pen ₹5 more than a pencil) tests a single condition: expected x − y = 5 with x the pen. Q2 (pens and pencils) tests forming a pair and standard form: expected 5x + 7y = 50 and 7x + 5y = 46, then a₁ = 5, b₁ = 7, c₁ = −50, a₂ = 7, b₂ = 5, c₂ = −46. Q3 (one number twice the other, sum 36) tests the direction of "twice": expected x = 2y and x + y = 36.
If Q1 is wrong, route to step 2 without running Q2 or Q3. Do not continue through Q3 if a need is already supported.

## 2 (Learn writing one equation)
redirect: lin2-one-equation-from-situation
mode: teach
reason: The student cannot yet translate a single condition into one equation, which forming a pair depends on.
then: 3

## 3 (Learn forming a pair)
state: learning

## 4 (Concept understood)
state: clarity
````

### aq1 · easy

**Stem:** A pen costs ₹5 more than a pencil. Write this as an equation. Say what your letters stand for.

**Answer:** Let x = cost of a pen and y = cost of a pencil, in ₹. Then x = y + 5, i.e. x − y = 5.

**Steps:**
1. Let me name the unknowns: x = cost of a pen in ₹, y = cost of a pencil in ₹.
2. The pen is ₹5 more, so x = y + 5.
3. Check with pencil ₹3: the pen should be ₹8, and 8 = 3 + 5. ✓

**Hints:** Which one costs more, the pen or the pencil? → Try a pencil price of ₹3. What would the pen cost?

### aq2 · medium

**Stem:** 5 pencils and 7 pens together cost ₹50, whereas 7 pencils and 5 pens together cost ₹46.
a) Write a pair of linear equations for this situation. Say what your letters stand for.
b) Write both equations in the form ax + by + c = 0 and state a₁, b₁, c₁, a₂, b₂, c₂.

**Answer:** a) Let x = cost of a pencil and y = cost of a pen, in ₹: 5x + 7y = 50 and 7x + 5y = 46. b) 5x + 7y − 50 = 0 and 7x + 5y − 46 = 0, so a₁ = 5, b₁ = 7, c₁ = −50, a₂ = 7, b₂ = 5, c₂ = −46. (If x is the pen, the a and b values swap.)

**Steps:**
1. Let me name the unknowns: x = cost of one pencil, y = cost of one pen, in ₹.
2. First fact: 5x + 7y = 50.
3. Second fact: 7x + 5y = 46.
4. Standard form: 5x + 7y − 50 = 0 and 7x + 5y − 46 = 0.
5. a₁ = 5, b₁ = 7, c₁ = −50; a₂ = 7, b₂ = 5, c₂ = −46.

**Hints:** There are two facts, so there should be two equations. → Keep x meaning the same item in both equations. → When ₹50 moves to the left side, what sign does it get?

### aq3 · medium

**Stem:** One number is twice another number, and their sum is 36. Write a pair of linear equations for this. Say what your letters stand for.

**Answer:** Let x = the larger number and y = the smaller number. x = 2y and x + y = 36.

**Steps:**
1. Let me name the numbers: x = the larger number, y = the smaller number.
2. The larger is twice the smaller: x = 2y.
3. Their sum is 36: x + y = 36.
4. Check with y = 5: x should be 10, and x = 2y gives 10. ✓

**Hints:** Which number is bigger? → Try the smaller number as 5. What should the larger be?

---

## 3. N07 · learn (problem first)

````markdown
# Teaching Plan: Forming a pair of equations from a situation
# Concept: lin2-forming-a-pair

## 1 (Try the taxi problem first)
Say: "A taxi charges a fixed amount for every ride, plus a fixed rate for each km. A 6 km ride costs ₹122. An 8 km ride costs ₹160." Tell the student they do not need to solve anything, only write equations.
Ask one question: "What two amounts don't we know?" Wait. Correct: the fixed charge and the charge per km.
Ask them to write: "Let x = fixed charge in ₹, y = charge per km in ₹."
Ask: "Write an equation for the 6 km ride." Correct: x + 6y = 122.
Ask: "Now the 8 km ride." Correct: x + 8y = 160.
If they are stuck after two nudges (for example "what would 6 km cost at ₹y per km?"), go to step 2. If both equations are right, go to step 3.

## 2 (Video if stuck)
play: https://www.khanacademy.org/math/ncert-math-class-9-new/x56891bfac37feca0:two-variables-one-line/x56891bfac37feca0:pair-of-linear-equations-in-two-variables/v/trolls-tolls-and-systems-of-equations-in-accent
Ask the student to watch the video. Wait for them to confirm they are done before moving on.
Ask: "In the video, how many facts did we get, and how many equations did they become?" Correct: two facts, two equations.
Return to the taxi problem and let the student write both equations again, one at a time. Expected answers as in step 1.

## 3 (Why we need two equations)
Ask: "With only x + 6y = 122, could we know the fixed charge?" Let the student try two different values of y. Correct: no; many pairs fit one equation (for example y = 10 gives x = 62, y = 15 gives x = 32).
Say: "Two different facts about the same two unknowns give a pair of equations. That pair is what we solve later in the chapter." Do not solve it now.

## 4 (Worked example: pens and pencils)
Say: "5 pencils and 7 pens together cost ₹50. 7 pencils and 5 pens together cost ₹46."
Ask the student to define the variables first. Correct: x = cost of one pencil, y = cost of one pen, in ₹.
For the first equation, write it with blanks for the student to fill: 5 × __ + 7 × __ = 50. Correct: 5x + 7y = 50.
Then let them write the second one fully. Correct: 7x + 5y = 46.
If they write 7y + 5x = 46 but meant x as pens, ask what x stands for in their first line. The same letter must mean the same thing in both equations.

## 5 (Guided practice: tickets and snacks)
Say: "2 movie tickets and 3 snack packs cost ₹850. 4 movie tickets and 1 snack pack cost ₹1100." The student defines the variables and writes both equations alone.
Correct: x = cost of a ticket, y = cost of a snack pack, in ₹; 2x + 3y = 850 and 4x + y = 1100.
On a mistake, help with that one equation only and ask them to write the other again.

## 6 (Standard form and the six coefficients)
Say that every pair can be written as a₁x + b₁y + c₁ = 0 and a₂x + b₂y + c₂ = 0.
Ask the student to rewrite the taxi pair this way. Correct: x + 6y − 122 = 0 and x + 8y − 160 = 0.
Ask for a₁, b₁, c₁ one at a time, then a₂, b₂, c₂. Correct: a₁ = 1, b₁ = 6, c₁ = −122; a₂ = 1, b₂ = 8, c₂ = −160.
If they say c₁ = 122, annotate the minus sign and ask what happens to +122 when it moves to the left side.

## 7 (Exit questions)
Ask one at a time. The student works alone.
a) "In a class quiz, 10 students took part. The number of girls is 4 more than the number of boys." Correct: x = number of girls, y = number of boys; x + y = 10 and x − y = 4. If they write y − x = 4 with x as girls, ask them to test with 7 girls and 3 boys.
b) "Akhila has ₹20 at a fair. A Giant Wheel ride costs ₹3 and a game of Hoopla costs ₹4. She plays Hoopla half as many times as she rides the Giant Wheel, and spends all ₹20." Correct: x = number of rides, y = number of Hoopla games; y = x/2 and 3x + 4y = 20. Then ask for the pair in standard form and its coefficients: x − 2y = 0 (a₁ = 1, b₁ = −2, c₁ = 0) and 3x + 4y − 20 = 0 (a₂ = 3, b₂ = 4, c₂ = −20). Accept −x + 2y = 0 with its matching coefficients.
If either is wrong after one nudge, make up a similar two-condition situation and let them write it unassisted.
````

---

## 4. N07 · master

````markdown
# Mastery: Forming a pair of linear equations from a situation

## 1 (Practice)
practice:true

Goal is for the student to understand how to form these pairs and master them. Do not solve any pair; the task ends when both equations (and, where asked, the coefficients) are written.

Follow the Practice loop:
- Find the step in stepsToSolve the student has not yet shown.
- Turn that exact step into ONE short spoken question. Do not use any other method unless the student used it first.
- Write at most one line with one blank. Stop and wait.
````

### q1 · easy · 60s

**Stem:** The sum of two numbers is 27 and their difference is 9. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = the larger number, y = the smaller number. x + y = 27 and x − y = 9.

**Steps:**
1. Let me name the numbers: x = the larger, y = the smaller.
2. Sum is 27: x + y = 27.
3. Difference is 9: x − y = 9.

**Hints:** Two facts are given: a sum and a difference. → Which number do you subtract from which so the difference is positive?

**Success criteria:** Both equations correct with variables defined. Accept y − x = 9 only if y is defined as the larger number.

### q2 · easy · 60s

**Stem:** 10 students of Class 10 took part in a maths quiz. The number of girls is 4 more than the number of boys. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = number of girls, y = number of boys. x + y = 10 and x − y = 4 (or x = y + 4).

**Steps:**
1. Let me name the unknowns: x = number of girls, y = number of boys.
2. Total students: x + y = 10.
3. Girls are 4 more than boys: x = y + 4, so x − y = 4.
4. Check with 7 girls and 3 boys: 7 + 3 = 10 and 7 − 3 = 4. ✓

**Hints:** How many students are there altogether? → Who is more, girls or boys? Test with 7 girls and 3 boys.

**Success criteria:** Both equations correct with variables defined. Accept x = y + 4 in place of x − y = 4.

### q3 · medium · 90s

**Stem:** 5 pencils and 7 pens together cost ₹50, whereas 7 pencils and 5 pens together cost ₹46. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = cost of a pencil, y = cost of a pen, in ₹. 5x + 7y = 50 and 7x + 5y = 46.

**Steps:**
1. Let me name the unknowns: x = cost of one pencil, y = cost of one pen, in ₹.
2. 5 pencils and 7 pens: 5x + 7y = 50.
3. 7 pencils and 5 pens: 7x + 5y = 46.

**Hints:** What does 5 pencils cost if one costs ₹x? → Make sure x is the pencil in both equations.

**Success criteria:** Both equations correct, with x and y defined including ₹. Accept the swapped labelling if used consistently.

### q4 · medium · 90s

**Stem:** 2 movie tickets and 3 snack packs cost ₹850. 4 movie tickets and 1 snack pack cost ₹1100. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = cost of a ticket, y = cost of a snack pack, in ₹. 2x + 3y = 850 and 4x + y = 1100.

**Steps:**
1. Let me name the unknowns: x = cost of one ticket, y = cost of one snack pack, in ₹.
2. First purchase: 2x + 3y = 850.
3. Second purchase: 4x + y = 1100.

**Hints:** Each purchase gives one equation. → One snack pack costs y, so 1 snack pack is just y.

**Success criteria:** Both equations correct with variables defined.

### q5 · medium · 90s

**Stem:** One number is twice another number, and their sum is 36. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = the larger number, y = the smaller number. x = 2y and x + y = 36.

**Steps:**
1. Let me name the numbers: x = the larger, y = the smaller.
2. The larger is twice the smaller: x = 2y.
3. Check with y = 5: x should be 10. ✓
4. Their sum: x + y = 36.

**Hints:** Which number is bigger? → Test your 'twice' equation with the smaller number as 5.

**Success criteria:** x = 2y (not y = 2x) when x is the larger; sum equation correct. Accept x − 2y = 0.

### q6 · medium · 120s

**Stem:** A taxi charges a fixed amount for every ride plus a fixed rate per km. A 6 km ride costs ₹122 and an 8 km ride costs ₹160. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = fixed charge in ₹, y = charge per km in ₹. x + 6y = 122 and x + 8y = 160.

**Steps:**
1. Let me name the unknowns: x = fixed charge, y = charge per km, both in ₹.
2. 6 km costs the fixed charge plus 6 times the rate: x + 6y = 122.
3. 8 km: x + 8y = 160.

**Hints:** What two amounts make up the fare? → The fixed charge is paid once, whatever the distance.

**Success criteria:** Both equations correct; the fixed charge appears once, not multiplied by the distance.

### q7 · medium · 120s

**Stem:** 200 people watched a show. Adult tickets cost ₹150 and child tickets cost ₹100. The total collection was ₹25,000. Form a pair of linear equations. (Do not solve.)

**Answer:** Let x = number of adults, y = number of children. x + y = 200 and 150x + 100y = 25000.

**Steps:**
1. Let me name the unknowns: x = number of adults, y = number of children.
2. Count of people: x + y = 200.
3. Money collected: 150x + 100y = 25000.

**Hints:** One fact is about how many people, the other about how much money. → What do x adult tickets cost?

**Success criteria:** Both equations correct: one count equation and one value equation. Accept 3x + 2y = 500 for the value equation.

### q8 · hard · 150s

**Stem:** 200 people watched a show. Adult tickets cost ₹150 and child tickets cost ₹100, and ₹25,000 was collected.
a) Form a pair of linear equations.
b) Write both in the form ax + by + c = 0.
c) State a₁, b₁, c₁, a₂, b₂, c₂.

**Answer:** a) x = adults, y = children: x + y = 200, 150x + 100y = 25000. b) x + y − 200 = 0 and 150x + 100y − 25000 = 0. c) a₁ = 1, b₁ = 1, c₁ = −200; a₂ = 150, b₂ = 100, c₂ = −25000.

**Steps:**
1. Let me name the unknowns: x = number of adults, y = number of children.
2. Count: x + y = 200.
3. Money: 150x + 100y = 25000.
4. Move the constants: x + y − 200 = 0 and 150x + 100y − 25000 = 0.
5. a₁ = 1, b₁ = 1, c₁ = −200.
6. a₂ = 150, b₂ = 100, c₂ = −25000.

**Hints:** Write the pair first, then move every term to the left side. → When a number crosses the equals sign, its sign changes. → If there is no number written before x, what is its coefficient?

**Success criteria:** Pair correct; standard form with the constant on the left; all six coefficients with correct signs. Accept the simplified 3x + 2y − 500 = 0 with a₂ = 3, b₂ = 2, c₂ = −500.

### q9 · hard · 240s

**Stem:** A shop sells sanitizer in small bottles at ₹10 and large bottles at ₹15. In June it sold 1000 bottles and collected ₹12,750. In July both prices went up by ₹2; it sold 2500 bottles and collected ₹34,250.
a) Taking x small and y large bottles sold in June, form the pair of equations for June.
b) Taking p small and q large bottles sold in July, form the pair of equations for July.
(Do not solve.)

**Answer:** a) x + y = 1000 and 10x + 15y = 12750 (or 2x + 3y = 2550). b) p + q = 2500 and 12p + 17q = 34250.

**Steps:**
1. June has two facts: the number of bottles and the money collected.
2. June count: x + y = 1000.
3. June money: 10x + 15y = 12750.
4. July prices: small ₹12, large ₹17.
5. July count: p + q = 2500.
6. July money: 12p + 17q = 34250.

**Hints:** Each month gives its own pair: one count equation and one money equation. → What are the July prices after the ₹2 increase? → June and July sold different numbers, so they need different letters.

**Success criteria:** All four equations correct. Accept 2x + 3y = 2550 for June money. Mixing June counts with July prices (e.g. 12x + 17y = 34250 with June's x, y) is not correct.
