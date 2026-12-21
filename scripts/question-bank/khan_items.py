"""Khan Academy questions in the bank.

The wording comes from the Khan scraper's saved pages (scripts/ka-import/exports/…/content.md),
the "Problem" block. The scraper saves only the first question Khan shows on each exercise
page, and no hints or solutions, so every step here is written by us.

capture : path under scripts/ka-import/exports/ to the resource folder.
"""
from ncert_items import FORM, GRAPH, RATIO, SUB, ELIM, WORD, ONE, STD, TWO_LINES, NONE

NEW10 = "xd6a17b08edbd2443-"
OLD10 = "x573d8ce20721c073-pair-of-linear-equations-in-two-variables-7dd4d791/resources/"
NEW9 = "x56891bfac37feca0-two-variables-one-line-51fb66a7/resources/"
G = NEW10 + "graphical-method-of-solving-fe487e12/resources/"
A = NEW10 + "algebraic-methods-of-solving-a-pair-of-linear-equations-7d0f7606/resources/"
U = NEW10 + "pair-of-linear-equations-in-two-variables-ncert-new-f2cc8385/resources/"

ITEMS = [
dict(id="KA-10-GRAPH-NUM", course="Class 10", exercise="Number of solutions to a system of equations graphically",
     capture=G + "exercise/graphical-solutions-to-systems-a7312915",
     sub=GRAPH, rigor="Easy", qtype="Multiple choice", diagram=TWO_LINES,
     steps="Write each line as y = mx + c to compare slopes.\n"
           "2x + 3y = −6 → y = −(2/3)x − 2, slope −2/3.\n"
           "3x − 4y = −12 → y = (3/4)x + 3, slope 3/4.\n"
           "The slopes are different, so the lines cross at exactly one point.\n"
           "Answer: Exactly one solution."),
dict(id="KA-10-QUIZ1-PARALLEL", course="Class 10", exercise="Unit quiz 1 (also in the unit test)",
     capture=A + "quiz/xd6a17b08edbd2443-pair-of-linear-equations-in-two-variables-ncert-new-quiz-1-3f6fdf70",
     sub=GRAPH, rigor="Easy", qtype="Multiple choice", diagram=TWO_LINES,
     steps="Both lines have slope 3.\n"
           "Their y-intercepts are different: 2 and −6.\n"
           "Same slope with different intercepts means the lines are parallel and never meet.\n"
           "Answer: No solutions."),
dict(id="KA-10-QUIZ1-POOL", course="Class 10", exercise="Unit quiz 1",
     capture=G + "quiz/xd6a17b08edbd2443-pair-of-linear-equations-in-two-variables-ncert-new-quiz-1-c3a9bb87",
     sub="Class 9: graph of one line (N05)", rigor="Easy", qtype="Graph", diagram="Graph with one line. Our graph tool can do this today.",
     steps="The level rises 6 cm every minute, so after 20 minutes it has risen 6 × 20 = 120 cm.\n"
           "It is 220 cm at 20 minutes, so it started at 220 − 120 = 100 cm.\n"
           "So level = 100 + 6 × time.\n"
           "Plot (0, 100) and (20, 220) and draw the line through them."),
dict(id="KA-10-SUB", course="Class 10", exercise="Systems of equations with substitution",
     capture=A + "exercise/systems_of_equations_with_substitution-296d20b2",
     sub=SUB, rigor="Easy", qtype="Fill in the answer", diagram=NONE,
     steps="The second equation already gives y: y = −x + 2.\n"
           "Substitute it into 5x − 7y = 58: 5x − 7(−x + 2) = 58\n"
           "5x + 7x − 14 = 58\n"
           "12x = 72, so x = 6.\n"
           "Then y = −6 + 2 = −4.\n"
           "Check: 5(6) − 7(−4) = 30 + 28 = 58.\n"
           "Answer: x = 6, y = −4.",
     check=(5, -7, 58, 1, 1, 2, 6, -4)),
dict(id="KA-10-QUIZ2-SUB", course="Class 10", exercise="Unit quiz 2",
     capture=A + "quiz/xd6a17b08edbd2443-pair-of-linear-equations-in-two-variables-ncert-new-quiz-2-d62ede40",
     sub=SUB, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="The second equation gives x: x = −y + 3.\n"
           "Substitute into 15x + 31y = −3: 15(−y + 3) + 31y = −3\n"
           "−15y + 45 + 31y = −3\n"
           "16y = −48, so y = −3.\n"
           "Then x = 3 + 3 = 6.\n"
           "Check: 15(6) + 31(−3) = 90 − 93 = −3.\n"
           "Answer: x = 6, y = −3.",
     check=(15, 31, -3, 1, 1, 3, 6, -3)),
dict(id="KA-10-ELIM-A", course="Class 10", exercise="Systems of equations with elimination",
     capture=A + "exercise/systems_of_equations_with_elimination-033cc269",
     sub=ELIM, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Write both with x first: 10x + 7y = 8 and −5x + 2y = 18.\n"
           "Multiply the second by 2: −10x + 4y = 36.\n"
           "Add to the first: 11y = 44, so y = 4.\n"
           "Then 10x + 28 = 8, so 10x = −20 and x = −2.\n"
           "Check: 2(4) − 5(−2) − 18 = 8 + 10 − 18 = 0.\n"
           "Answer: x = −2, y = 4.",
     check=(10, 7, 8, -5, 2, 18, -2, 4)),
dict(id="KA-10-ELIM-B", course="Class 10", exercise="Systems of equations with elimination (easier)",
     capture=A + "exercise/systems_of_equations_with_elimination_0-5-d5bd30a0",
     sub=ELIM, rigor="Easy", qtype="Fill in the answer", diagram=NONE,
     steps="The x terms are 7x and −7x, so adding the equations removes x.\n"
           "(2y + 7x) + (5y − 7x) = −5 + 12\n"
           "7y = 7, so y = 1.\n"
           "Then 2(1) + 7x = −5, so 7x = −7 and x = −1.\n"
           "Check: 5(1) − 7(−1) = 5 + 7 = 12.\n"
           "Answer: x = −1, y = 1.",
     check=(7, 2, -5, -7, 5, 12, -1, 1)),
dict(id="KA-10-ELIM-C", course="Class 10", exercise="Systems of equations with elimination",
     capture=U + "exercise/systems_of_equations_with_elimination-033cc269",
     sub=ELIM, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Write both with x first: 10x + 3y = 54 and −2x + 5y = 34.\n"
           "Multiply the second by 5: −10x + 25y = 170.\n"
           "Add to the first: 28y = 224, so y = 8.\n"
           "Then 10x + 24 = 54, so 10x = 30 and x = 3.\n"
           "Check: 5(8) − 2(3) − 34 = 40 − 6 − 34 = 0.\n"
           "Answer: x = 3, y = 8.",
     check=(10, 3, 54, -2, 5, 34, 3, 8)),
dict(id="KA-10-QUIZ2-ELIM", course="Class 10", exercise="Unit quiz 2",
     capture=G + "quiz/xd6a17b08edbd2443-pair-of-linear-equations-in-two-variables-ncert-new-quiz-2-ff13491d",
     sub=ELIM, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Write both with x first: 4x − 9y = 20 and 16x − 7y = 80.\n"
           "Multiply the first by 4: 16x − 36y = 80.\n"
           "Subtract it from the second: (16x − 7y) − (16x − 36y) = 80 − 80, so 29y = 0 and y = 0.\n"
           "Then 4x = 20, so x = 5.\n"
           "Check: 16(5) − 7(0) − 80 = 0.\n"
           "Answer: x = 5, y = 0.",
     check=(4, -9, 20, 16, -7, 80, 5, 0)),
dict(id="KA-9-SUB", course="Class 9 (new)", exercise="Systems of equations with substitution",
     capture=NEW9 + "exercise/systems_of_equations_with_substitution-1af2dadc",
     sub=SUB, rigor="Easy", qtype="Fill in the answer", diagram=NONE,
     steps="The second equation gives x: x = y − 4.\n"
           "Substitute into −10x + 3y = 5: −10(y − 4) + 3y = 5\n"
           "−10y + 40 + 3y = 5\n"
           "−7y = −35, so y = 5.\n"
           "Then x = 5 − 4 = 1.\n"
           "Check: −10(1) + 3(5) = 5.\n"
           "Answer: x = 1, y = 5.",
     check=(-10, 3, 5, 1, -1, -4, 1, 5)),
dict(id="KA-9-QUIZ4-ELIM", course="Class 9 (new)", exercise="Unit quiz 4",
     capture=NEW9 + "quiz/x56891bfac37feca0-two-variables-one-line-quiz-4-6afa09c7",
     sub=ELIM, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Write as 5x − 2y = 4 and 3x + 16y = 54.\n"
           "Multiply the first by 8: 40x − 16y = 32.\n"
           "Add to the second: 43x = 86, so x = 2.\n"
           "Then 5(2) − 2y = 4, so 2y = 6 and y = 3.\n"
           "Check: 3(2) + 16(3) − 54 = 6 + 48 − 54 = 0.\n"
           "Answer: x = 2, y = 3.",
     check=(5, -2, 4, 3, 16, 54, 2, 3)),
dict(id="KA-9-QUIZ5-GRAPH", course="Class 9 (new)", exercise="Unit quiz 5",
     capture=NEW9 + "quiz/x56891bfac37feca0-two-variables-one-line-quiz-5-561373d8",
     sub=GRAPH, rigor="Easy", qtype="Graph", diagram=TWO_LINES,
     steps="Line 1, y = −5x + 6: points (0, 6) and (1, 1).\n"
           "Line 2, y = 3x − 2: points (0, −2) and (1, 1).\n"
           "Plot both lines; they meet at (1, 1).\n"
           "Check: −5(1) + 6 = 1 and 3(1) − 2 = 1.\n"
           "Answer: x = 1, y = 1.",
     check=(5, 1, 6, -3, 1, -2, 1, 1)),
dict(id="KA-9-COINCIDENT", course="Class 9 (new)", exercise="Chapter-end challenges 1",
     capture=NEW9 + "exercise/two-variables-one-line-chapter-end-challenges-1-37038e2e",
     sub=RATIO, rigor="Easy", qtype="Multiple choice", diagram=NONE,
     steps="Coincident lines need a1/a2 = b1/b2 = c1/c2.\n"
           "4x + 6y − 16 = 0: ratios 2/4, 3/6, −8/−16, all equal to 1/2. Coincident.\n"
           "6x + 9y − 16 = 0: 2/6 = 3/9 = 1/3 but −8/−16 = 1/2. Parallel, not coincident.\n"
           "2x − 3y − 8 = 0: 2/2 = 1 but 3/−3 = −1. Intersecting.\n"
           "4x + 6y − 8 = 0: 1/2 = 1/2 but −8/−8 = 1. Parallel.\n"
           "Answer: 4x + 6y − 16 = 0."),
dict(id="KA-9-COEFF", course="Class 9 (new)", exercise="Identifying standard coefficients of equations",
     capture=NEW9 + "exercise/identifying-standard-coefficients-of-equations-fd2524bc",
     sub=STD, rigor="Easy", qtype="Fill in the answer", diagram=NONE,
     steps="Move every term to the left: x − 4y = 0.\n"
           "Compare with ax + by + c = 0: a = 1, b = −4, c = 0."),
dict(id="KA-OLD-K", course="Class 10 (old)", exercise="Number of solutions (given a solution type, find a variable)",
     capture=OLD10 + "exercise/given-solution-find-variable-66c40adb",
     sub=RATIO, rigor="Easy", qtype="Fill in the answer", diagram=NONE,
     steps="A unique solution needs a1/a2 ≠ b1/b2.\n"
           "a1/a2 = 3/2 and b1/b2 = k/1 = k.\n"
           "The pair fails to have a unique solution only when k = 3/2.\n"
           "Answer: k ≠ 3/2."),
dict(id="KA-OLD-QUIZ1", course="Class 10 (old)", exercise="Unit quiz 1",
     capture=OLD10 + "quiz/x573d8ce20721c073-pair-of-linear-equations-in-two-variables-quiz-1-34b5d1d7",
     sub=GRAPH, rigor="Easy", qtype="Multiple choice", diagram=TWO_LINES,
     steps="Slopes are 3 and −2, which are different, so the lines cross once.\n"
           "Both have y-intercept 3, so they cross at (0, 3).\n"
           "Answer: Exactly one solution."),
dict(id="KA-OLD-SUB", course="Class 10 (old)", exercise="Systems of equations with substitution",
     capture=OLD10 + "exercise/systems_of_equations_with_substitution-8172f049",
     sub=SUB, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="The second equation gives y: y = 2x + 9.\n"
           "Substitute into 7x + 10y = 36: 7x + 10(2x + 9) = 36\n"
           "7x + 20x + 90 = 36\n"
           "27x = −54, so x = −2.\n"
           "Then y = 2(−2) + 9 = 5.\n"
           "Check: 7(−2) + 10(5) = −14 + 50 = 36.\n"
           "Answer: x = −2, y = 5.",
     check=(7, 10, 36, -2, 1, 9, -2, 5)),
dict(id="KA-OLD-ELIM", course="Class 10 (old)", exercise="Systems of equations with elimination",
     capture=OLD10 + "exercise/systems_of_equations_with_elimination-70fcb950",
     sub=ELIM, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Multiply −2x + 5y = 13 by 8: −16x + 40y = 104.\n"
           "Add to 16x + 3y = 25: 43y = 129, so y = 3.\n"
           "Then −2x + 15 = 13, so x = 1.\n"
           "Check: 16(1) + 3(3) = 25.\n"
           "Answer: x = 1, y = 3.",
     check=(-2, 5, 13, 16, 3, 25, 1, 3)),
dict(id="KA-OLD-MILK", course="Class 10 (old)", exercise="Systems of equations word problems",
     capture=OLD10 + "exercise/understanding-systems-of-equations-word-problems-bcad96fe",
     sub=WORD + " · money", rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Let a litre of milk cost $m and a loaf of bread $b.\n"
           "3m + 5b = 11 … (1)\n"
           "4m + 4b = 10, so m + b = 2.5 … (2)\n"
           "From (2): m = 2.5 − b. Substitute in (1): 7.5 − 3b + 5b = 11, so 2b = 3.5 and b = 1.75.\n"
           "Then m = 0.75.\n"
           "Check: 3(0.75) + 5(1.75) = 2.25 + 8.75 = 11.\n"
           "Milk $0.75 a litre; bread $1.75 a loaf.",
     check=(3, 5, 11, 4, 4, 10, "3/4", "7/4")),
dict(id="KA-OLD-MARIE", course="Class 10 (old)", exercise="Word problems involving pair of linear equations (advanced)",
     capture=OLD10 + "exercise/word-problems-involving-pair-of-linear-equations-advanced-5ab822da",
     sub=FORM, rigor="Medium", qtype="Multiple choice (choose 2)", diagram=NONE,
     steps="Now Marie is thrice her son's age: m = 3s.\n"
           "After 12 years both are 12 years older: Marie is m + 12, her son s + 12.\n"
           "Then Marie is twice his age: m + 12 = 2(s + 12).\n"
           "Answers: m = 3s and m + 12 = 2(s + 12).\n"
           "(m − 12 = 2(s − 12) describes 12 years ago, and 3m = s reverses 'thrice'.)"),
dict(id="KA-OLD-EUDORA", course="Class 10 (old)", exercise="Forming equations with two variables",
     capture=OLD10 + "exercise/writing-equations-in-two-variables-764a59f2",
     sub=ONE, rigor="Medium", qtype="Fill in the answer", diagram=NONE,
     steps="Distance = speed × time.\n"
           "Running: 2 hours at e km/h covers 2e km. Flying: 1 hour at j km/h covers j km.\n"
           "Total 120 km: 2e + j = 120.\n"
           "So 2e = 120 − j and e = 60 − j/2."),
]
