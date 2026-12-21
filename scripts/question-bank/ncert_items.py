"""Every NCERT question in the bank, and where to find its exact wording in the PDF.

How a question's wording is found:
  start / end : the stem is the book text from `start` up to (not including) `end`.
                Both are copied from the book. If either is missing, extract.py stops.
  lead        : (start, end) of an instruction shared by several parts, e.g. "Solve by substitution".
  restored    : used only where symbols are lost in extraction (stacked fractions, roots,
                two-column layout, decorative first letters). Typed from the page image;
                `restored_why` says why. The sheet marks these rows.

Steps:
  steps_by = "book" : the book's own worked solution, line by line, fractions written inline.
  steps_by = "us"   : the book gives no solution, so we wrote one.

check: (a1, b1, c1, a2, b2, c2, x, y) for a1x + b1y = c1, a2x + b2y = c2.
       build.py solves the pair and stops if the answer does not match.
"""

C10 = "jemh103"   # NCERT Mathematics Class 10, Chapter 3 (Reprint 2026-27)
G9 = "iemh205"    # NCERT Ganita Manjari Grade 9 Part II, Chapter 13

# Sub-topic names, matching the "Nodes" tab of the sheet
FORM = "Forming a pair of equations (N07)"
GRAPH = "Graphical solution and the three cases (N08)"
RATIO = "Consistency by ratios, finding k (N09)"
SUB = "Substitution method (N10)"
ELIM = "Elimination method (N11)"
WORD = "Word problems (N12)"
ONE = "Class 9: writing one equation (N03)"
STD = "Class 9: standard form and coefficients (N02)"

TWO_LINES = "Graph with two lines. Our graph tool can draw only one line today."
NONE = "None"

ITEMS = [
# ───────────────────────── NCERT Class 10, Chapter 3 ─────────────────────────
dict(id="C10-3.1-AKHILA", book=C10, ref="§3.1 Introduction",
     start="Akhila went to a fair in her village.", end="May be you will try it",
     sub=FORM, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="Denote the number of rides that Akhila had by x, and the number of times she played Hoopla by y.\n"
           "Hoopla is half the rides: y = (1/2)x … (1)\n"
           "Each ride costs ₹3 and each Hoopla game ₹4, and she spent ₹20: 3x + 4y = 20 … (2)\n"
           "(The book solves this pair later in the chapter: x = 4 rides, y = 2 games.)",
     check=(1, -2, 0, 3, 4, 20, 4, 2)),

dict(id="C10-EX1", book=C10, ref="Example 1",
     restored="Check graphically whether the pair of equations\nx + 3y = 6 (1)\nand 2x – 3y = 12 (2)\nis consistent. If so, solve them graphically.",
     restored_why="Equation layout scrambled in extraction; typed from page 26.",
     start="Check graphically whether the pair of equations", end="Solution : Let us draw the graphs",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="book",
     steps="Find two solutions of each equation (Table 3.2).\n"
           "For x + 3y = 6, write y = (6 − x)/3: x = 0 gives y = 2; x = 6 gives y = 0.\n"
           "For 2x − 3y = 12, write y = (2x − 12)/3: x = 0 gives y = −4; x = 3 gives y = −2.\n"
           "Plot A(0, 2), B(6, 0), P(0, −4) and Q(3, −2). Join AB and PQ (Fig. 3.1).\n"
           "The point B(6, 0) is common to both lines.\n"
           "So the solution is x = 6, y = 0, and the pair is consistent.",
     check=(1, 3, 6, 2, -3, 12, 6, 0)),

dict(id="C10-EX2", book=C10, ref="Example 2",
     restored="Graphically, find whether the following pair of equations has no solution, unique solution or infinitely many solutions:\n"
              "5x – 8y + 1 = 0 (1)\n3x – (24/5)y + 3/5 = 0 (2)",
     restored_why="Stacked fractions (24/5, 3/5) lost in extraction; typed from page 27.",
     start="Graphically, find whether the following pair of equations", end="Solution : Multiplying Equation (2)",
     sub=RATIO, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="Multiply Equation (2) by 5/3:\n"
           "5x − 8y + 1 = 0\n"
           "This is the same as Equation (1).\n"
           "So the lines are coincident, and the equations have infinitely many solutions.\n"
           "(Plot a few points on the graph and verify it yourself.)"),

dict(id="C10-EX3", book=C10, ref="Example 3",
     start="Champa went to a ‘Sale’", end="Solution : Let us denote the number of pants",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="book",
     steps="Let the number of pants be x and the number of skirts be y.\n"
           "Skirts are two less than twice the pants: y = 2x − 2 … (1)\n"
           "Skirts are four less than four times the pants: y = 4x − 4 … (2)\n"
           "Two solutions of (1): (2, 2) and (0, −2). Two solutions of (2): (0, −4) and (1, 0) (Table 3.3).\n"
           "Plot the points and draw both lines (Fig. 3.2).\n"
           "The lines intersect at (1, 0), so x = 1, y = 0.\n"
           "Champa bought 1 pant and no skirt.\n"
           "Verify the answer by checking it against the conditions of the problem.",
     check=(2, -1, 2, 4, -1, 4, 1, 0)),

dict(id="C10-3.1-Q1i", book=C10, ref="Exercise 3.1 Q1(i)",
     lead=("Form the pair of linear equations in the following problems, and find their solutions graphically.", "(i) 10 students"),
     start="10 students of Class X took part", end="(ii) 5 pencils and 7 pens",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="us",
     steps="Let the number of girls be x and the number of boys be y.\n"
           "Total students: x + y = 10 … (1)\n"
           "Girls are 4 more than boys: x = y + 4, that is x − y = 4 … (2)\n"
           "Two points on (1): (10, 0) and (0, 10). Two points on (2): (4, 0) and (5, 1).\n"
           "Plot both lines on the same graph.\n"
           "They meet at (7, 3).\n"
           "Check: 7 + 3 = 10 and 7 − 3 = 4.\n"
           "So 7 girls and 3 boys took part.",
     check=(1, 1, 10, 1, -1, 4, 7, 3)),

dict(id="C10-3.1-Q1ii", book=C10, ref="Exercise 3.1 Q1(ii)",
     lead=("Form the pair of linear equations in the following problems, and find their solutions graphically.", "(i) 10 students"),
     start="5 pencils and 7 pens together cost", end="2. On comparing the ratios",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="us",
     steps="Let the cost of one pencil be ₹x and of one pen be ₹y.\n"
           "5 pencils and 7 pens cost ₹50: 5x + 7y = 50 … (1)\n"
           "7 pencils and 5 pens cost ₹46: 7x + 5y = 46 … (2)\n"
           "Two points on (1): (10, 0) and (3, 5). Two points on (2): (3, 5) and (8, −2).\n"
           "Plot both lines on the same graph.\n"
           "They meet at (3, 5).\n"
           "Check: 5(3) + 7(5) = 15 + 35 = 50 and 7(3) + 5(5) = 21 + 25 = 46.\n"
           "So a pencil costs ₹3 and a pen costs ₹5.",
     check=(5, 7, 50, 7, 5, 46, 3, 5)),
]

def ratio_q(id_, ref, pair, a, b, c, verdict, rigor="Easy", page="29", kind="lines"):
    lead = ("On comparing the ratios a1/a2, b1/b2 and c1/c2, find out whether the lines representing the following "
            "pairs of linear equations intersect at a point, are parallel or coincident:") if kind == "lines" else \
           ("On comparing the ratios a1/a2, b1/b2 and c1/c2, find out whether the following pair of linear equations "
            "are consistent, or inconsistent.")
    return dict(id=id_, book=C10, ref=ref, restored=lead + "\n" + pair,
                restored_why=f"Ratio fractions and two-column layout lost in extraction; typed from page {page}.",
                start="On comparing the ratios", end="following", sub=RATIO, rigor=rigor, qtype="Short answer",
                diagram=NONE, steps_by="us",
                steps=f"Write the coefficients and compare the ratios.\n{a}\n{b}\n{c}\n{verdict}")

ITEMS += [
ratio_q("C10-3.1-Q2i", "Exercise 3.1 Q2(i)", "(i) 5x – 4y + 8 = 0\n7x + 6y – 9 = 0",
        "a1/a2 = 5/7", "b1/b2 = −4/6 = −2/3", "5/7 ≠ −2/3",
        "Since a1/a2 ≠ b1/b2, the lines intersect at a point."),
ratio_q("C10-3.1-Q2ii", "Exercise 3.1 Q2(ii)", "(ii) 9x + 3y + 12 = 0\n18x + 6y + 24 = 0",
        "a1/a2 = 9/18 = 1/2", "b1/b2 = 3/6 = 1/2", "c1/c2 = 12/24 = 1/2",
        "All three ratios are equal, so the lines are coincident."),
ratio_q("C10-3.1-Q2iii", "Exercise 3.1 Q2(iii)", "(iii) 6x – 3y + 10 = 0\n2x – y + 9 = 0",
        "a1/a2 = 6/2 = 3", "b1/b2 = −3/−1 = 3", "c1/c2 = 10/9",
        "a1/a2 = b1/b2 ≠ c1/c2, so the lines are parallel."),
ratio_q("C10-3.1-Q3i", "Exercise 3.1 Q3(i)", "(i) 3x + 2y = 5 ; 2x – 3y = 7",
        "a1/a2 = 3/2", "b1/b2 = 2/−3 = −2/3", "3/2 ≠ −2/3",
        "The lines intersect, so the pair is consistent (one solution).", kind="consistent"),
ratio_q("C10-3.1-Q3ii", "Exercise 3.1 Q3(ii)", "(ii) 2x – 3y = 8 ; 4x – 6y = 9",
        "a1/a2 = 2/4 = 1/2", "b1/b2 = −3/−6 = 1/2", "c1/c2 = 8/9",
        "a1/a2 = b1/b2 ≠ c1/c2: parallel lines, so the pair is inconsistent (no solution).", kind="consistent"),
ratio_q("C10-3.1-Q3iii", "Exercise 3.1 Q3(iii)", "(iii) (3/2)x + (5/3)y = 7 ; 9x – 10y = 14",
        "a1/a2 = (3/2) ÷ 9 = 1/6", "b1/b2 = (5/3) ÷ (−10) = −1/6", "1/6 ≠ −1/6",
        "The lines intersect, so the pair is consistent (one solution).", rigor="Medium", kind="consistent"),
ratio_q("C10-3.1-Q3iv", "Exercise 3.1 Q3(iv)", "(iv) 5x – 3y = 11 ; – 10x + 6y = –22",
        "a1/a2 = 5/−10 = −1/2", "b1/b2 = −3/6 = −1/2", "c1/c2 = 11/−22 = −1/2",
        "All three ratios are equal: coincident lines, so the pair is consistent (infinitely many solutions).", kind="consistent"),
ratio_q("C10-3.1-Q3v", "Exercise 3.1 Q3(v)", "(v) (4/3)x + 2y = 8 ; 2x + 3y = 12",
        "a1/a2 = (4/3) ÷ 2 = 2/3", "b1/b2 = 2/3", "c1/c2 = 8/12 = 2/3",
        "All three ratios are equal: coincident lines, so the pair is consistent (infinitely many solutions).",
        rigor="Medium", kind="consistent"),
]

def q4(id_, ref, pair, steps, check=None, rigor="Medium"):
    return dict(id=id_, book=C10, ref=ref,
                restored="Which of the following pairs of linear equations are consistent/inconsistent? If consistent, "
                         "obtain the solution graphically:\n" + pair,
                restored_why="Two-column layout lost in extraction; typed from page 29.",
                start="Which of the following pairs of linear equations are consistent/inconsistent?", end="5. Half the perimeter",
                sub=GRAPH, rigor=rigor, qtype="Graph", diagram=TWO_LINES, steps_by="us", steps=steps, check=check)

ITEMS += [
q4("C10-3.1-Q4i", "Exercise 3.1 Q4(i)", "(i) x + y = 5, 2x + 2y = 10",
   "Ratios: a1/a2 = 1/2, b1/b2 = 1/2, c1/c2 = 5/10 = 1/2. All equal.\n"
   "So the lines coincide and the pair is consistent with infinitely many solutions.\n"
   "Points on x + y = 5: (0, 5), (5, 0), (2, 3).\n"
   "The second equation is the first multiplied by 2, so it gives the same line.\n"
   "Every point on the line is a solution, for example (2, 3) or (1, 4)."),
q4("C10-3.1-Q4ii", "Exercise 3.1 Q4(ii)", "(ii) x – y = 8, 3x – 3y = 16",
   "Ratios: a1/a2 = 1/3, b1/b2 = −1/−3 = 1/3, c1/c2 = 8/16 = 1/2.\n"
   "a1/a2 = b1/b2 ≠ c1/c2, so the lines are parallel.\n"
   "The pair is inconsistent: there is no solution, so there is nothing to solve graphically."),
q4("C10-3.1-Q4iii", "Exercise 3.1 Q4(iii)", "(iii) 2x + y – 6 = 0, 4x – 2y – 4 = 0",
   "Ratios: a1/a2 = 2/4 = 1/2, b1/b2 = 1/−2 = −1/2. They differ, so the pair is consistent.\n"
   "Points on 2x + y = 6: (0, 6), (3, 0).\n"
   "Points on 4x − 2y = 4, that is y = 2x − 2: (0, −2), (1, 0).\n"
   "Plot both lines on the same graph.\n"
   "They meet at (2, 2).\n"
   "Check: 2(2) + 2 − 6 = 0 and 4(2) − 2(2) − 4 = 0.\n"
   "Solution: x = 2, y = 2.", check=(2, 1, 6, 4, -2, 4, 2, 2)),
q4("C10-3.1-Q4iv", "Exercise 3.1 Q4(iv)", "(iv) 2x – 2y – 2 = 0, 4x – 4y – 5 = 0",
   "Ratios: a1/a2 = 2/4 = 1/2, b1/b2 = −2/−4 = 1/2, c1/c2 = −2/−5 = 2/5.\n"
   "a1/a2 = b1/b2 ≠ c1/c2, so the lines are parallel.\n"
   "The pair is inconsistent: no solution."),

dict(id="C10-3.1-Q5", book=C10, ref="Exercise 3.1 Q5",
     start="Half the perimeter of a rectangular garden", end="6. Given the linear equation",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="us",
     steps="Let the length be x m and the width be y m.\n"
           "Half the perimeter is length + width: x + y = 36 … (1)\n"
           "Length is 4 m more than width: x = y + 4, that is x − y = 4 … (2)\n"
           "Points on (1): (36, 0), (0, 36), (20, 16). Points on (2): (4, 0), (20, 16).\n"
           "Plot both lines; they meet at (20, 16).\n"
           "Check: 20 + 16 = 36 and 20 − 16 = 4.\n"
           "The garden is 20 m long and 16 m wide.",
     check=(1, 1, 36, 1, -1, 4, 20, 16)),
]

def q6(id_, ref, part, steps):
    return dict(id=id_, book=C10, ref=ref,
                restored="Given the linear equation 2x + 3y – 8 = 0, write another linear equation in two variables such that "
                         "the geometrical representation of the pair so formed is:\n" + part,
                restored_why="Two-column layout of the parts lost in extraction; typed from page 29.",
                start="Given the linear equation 2x + 3y – 8 = 0", end="7. Draw the graphs",
                sub=RATIO, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us", steps=steps)

ITEMS += [
q6("C10-3.1-Q6i", "Exercise 3.1 Q6(i)", "(i) intersecting lines",
   "For intersecting lines we need a1/a2 ≠ b1/b2.\n"
   "Choose different x and y coefficients that are not in the ratio 2 : 3, for example 3x + 2y − 7 = 0.\n"
   "Check: a1/a2 = 2/3 and b1/b2 = 3/2, which are not equal.\n"
   "Any equation with a1/a2 ≠ b1/b2 is correct."),
q6("C10-3.1-Q6ii", "Exercise 3.1 Q6(ii)", "(ii) parallel lines",
   "For parallel lines we need a1/a2 = b1/b2 ≠ c1/c2.\n"
   "Multiply the x and y coefficients by the same number (say 2), but not the constant: 4x + 6y − 9 = 0.\n"
   "Check: a1/a2 = 2/4 = 1/2, b1/b2 = 3/6 = 1/2, c1/c2 = −8/−9 = 8/9.\n"
   "Any equation of the form 2kx + 3ky + c = 0 with c ≠ −8k is correct."),
q6("C10-3.1-Q6iii", "Exercise 3.1 Q6(iii)", "(iii) coincident lines",
   "For coincident lines we need a1/a2 = b1/b2 = c1/c2.\n"
   "Multiply the whole equation by the same number (say 2): 4x + 6y − 16 = 0.\n"
   "Check: every ratio equals 1/2.\n"
   "Any non-zero multiple of 2x + 3y − 8 = 0 is correct."),

dict(id="C10-3.1-Q7", book=C10, ref="Exercise 3.1 Q7",
     start="Draw the graphs of the equations x – y + 1 = 0", end="3.3 Algebraic Methods",
     sub=GRAPH, rigor="Hard", qtype="Graph", diagram=TWO_LINES + " The triangle also needs shading.", steps_by="us",
     steps="Points on x − y + 1 = 0, that is y = x + 1: (0, 1), (−1, 0), (2, 3).\n"
           "Points on 3x + 2y − 12 = 0, that is y = (12 − 3x)/2: (0, 6), (4, 0), (2, 3).\n"
           "Plot both lines on the same graph.\n"
           "They meet at (2, 3).\n"
           "The first line meets the x-axis at (−1, 0); the second at (4, 0).\n"
           "So the triangle has vertices (−1, 0), (4, 0) and (2, 3).\n"
           "Shade the region enclosed by the two lines and the x-axis.",
     check=(1, -1, -1, 3, 2, 12, 2, 3)),

dict(id="C10-EX4", book=C10, ref="Example 4",
     restored="Solve the following pair of equations by substitution method:\n7x – 15y = 2 (1)\nx + 2y = 3 (2)",
     restored_why="Equation layout scrambled in extraction; typed from page 30.",
     start="Solve the following pair of equations by substitution method: 7x", end="Solution : Step 1",
     sub=SUB, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="Step 1: Take Equation (2), x + 2y = 3, and write it as x = 3 − 2y … (3)\n"
           "Step 2: Substitute this value of x in Equation (1):\n"
           "7(3 − 2y) − 15y = 2\n"
           "21 − 14y − 15y = 2\n"
           "−29y = −19\n"
           "y = 19/29\n"
           "Step 3: Substitute this value of y in Equation (3):\n"
           "x = 3 − 2(19/29) = 49/29\n"
           "So the solution is x = 49/29, y = 19/29.\n"
           "Verification: substitute x = 49/29 and y = 19/29 and check that both equations are satisfied.",
     check=(7, -15, 2, 1, 2, 3, "49/29", "19/29")),

dict(id="C10-EX5", book=C10, ref="Example 5",
     start="Aftab tells his daughter,", end="Solution : Let s and t",
     sub=WORD + " · ages", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="book",
     steps="Let s and t be the ages (in years) of Aftab and his daughter.\n"
           "Seven years ago: s − 7 = 7(t − 7), that is s − 7t + 42 = 0 … (1)\n"
           "Three years from now: s + 3 = 3(t + 3), that is s − 3t = 6 … (2)\n"
           "From (2): s = 3t + 6.\n"
           "Put this in (1): (3t + 6) − 7t + 42 = 0, so 4t = 48, which gives t = 12.\n"
           "Put t = 12 in (2): s = 3(12) + 6 = 42.\n"
           "Aftab is 42 years old and his daughter is 12.\n"
           "Verify the answer against the conditions of the problem.",
     check=(1, -7, -42, 1, -3, 6, 42, 12)),

dict(id="C10-EX6", book=C10, ref="Example 6",
     start="In a shop the cost of 2 pencils and 3 erasers", end="Solution : The pair of linear equations formed were: 2x",
     sub=SUB, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="The pair of equations is 2x + 3y = 9 … (1) and 4x + 6y = 18 … (2)\n"
           "From (1): x = (9 − 3y)/2 … (3)\n"
           "Substitute in (2): 4(9 − 3y)/2 + 6y = 18\n"
           "18 − 6y + 6y = 18\n"
           "18 = 18\n"
           "This is true for every value of y, so we get no particular value of y or x.\n"
           "Both equations are the same, so there are infinitely many solutions.\n"
           "We cannot find a unique cost of a pencil and an eraser."),

dict(id="C10-EX7", book=C10, ref="Example 7",
     start="Two rails are represented by the equations", end="Solution : The pair of linear equations formed were: x",
     sub=SUB, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="The pair is x + 2y − 4 = 0 … (1) and 2x + 4y − 12 = 0 … (2)\n"
           "From (1): x = 4 − 2y.\n"
           "Substitute in (2): 2(4 − 2y) + 4y − 12 = 0\n"
           "8 − 12 = 0\n"
           "−4 = 0, which is false.\n"
           "So the equations have no common solution: the two rails will not cross each other."),
]

def q32_1(id_, part, steps, check=None, rigor="Medium"):
    return dict(id=id_, book=C10, ref="Exercise 3.2 Q1" + part.split(")")[0] + ")",
                restored="Solve the following pair of linear equations by the substitution method.\n" + part,
                restored_why="Two-column layout, fractions and square roots lost in extraction; typed from page 33.",
                start="Solve the following pair of linear equations by the substitution method.", end="2. Solve 2x + 3y = 11",
                sub=SUB, rigor=rigor, qtype="Short answer", diagram=NONE, steps_by="us", steps=steps, check=check)

ITEMS += [
q32_1("C10-3.2-Q1i", "(i) x + y = 14\nx – y = 4",
      "From x + y = 14: x = 14 − y.\n"
      "Substitute in x − y = 4: (14 − y) − y = 4\n"
      "14 − 2y = 4\n"
      "2y = 10, so y = 5.\n"
      "Then x = 14 − 5 = 9.\n"
      "Check: 9 + 5 = 14 and 9 − 5 = 4.\n"
      "Solution: x = 9, y = 5.", check=(1, 1, 14, 1, -1, 4, 9, 5), rigor="Easy"),
q32_1("C10-3.2-Q1ii", "(ii) s – t = 3\ns/3 + t/2 = 6",
      "From s − t = 3: s = t + 3.\n"
      "Clear fractions in the second equation by multiplying by 6: 2s + 3t = 36.\n"
      "Substitute s = t + 3: 2(t + 3) + 3t = 36\n"
      "2t + 6 + 3t = 36\n"
      "5t = 30, so t = 6.\n"
      "Then s = 6 + 3 = 9.\n"
      "Check: 9 − 6 = 3 and 9/3 + 6/2 = 3 + 3 = 6.\n"
      "Solution: s = 9, t = 6.", check=(1, -1, 3, 2, 3, 36, 9, 6)),
q32_1("C10-3.2-Q1iii", "(iii) 3x – y = 3\n9x – 3y = 9",
      "From 3x − y = 3: y = 3x − 3.\n"
      "Substitute in 9x − 3y = 9: 9x − 3(3x − 3) = 9\n"
      "9x − 9x + 9 = 9\n"
      "9 = 9, which is true for every x.\n"
      "So the pair has infinitely many solutions: every (x, 3x − 3), for example (1, 0), (2, 3)."),
q32_1("C10-3.2-Q1iv", "(iv) 0.2x + 0.3y = 1.3\n0.4x + 0.5y = 2.3",
      "Multiply both equations by 10 to remove decimals: 2x + 3y = 13 and 4x + 5y = 23.\n"
      "From 2x + 3y = 13: x = (13 − 3y)/2.\n"
      "Substitute in 4x + 5y = 23: 4(13 − 3y)/2 + 5y = 23\n"
      "26 − 6y + 5y = 23\n"
      "−y = −3, so y = 3.\n"
      "Then x = (13 − 9)/2 = 2.\n"
      "Check: 0.2(2) + 0.3(3) = 0.4 + 0.9 = 1.3 and 0.4(2) + 0.5(3) = 0.8 + 1.5 = 2.3.\n"
      "Solution: x = 2, y = 3.", check=(2, 3, 13, 4, 5, 23, 2, 3)),
q32_1("C10-3.2-Q1v", "(v) √2x + √3y = 0\n√3x – √8y = 0",
      "From √2x + √3y = 0: x = −(√3/√2)y.\n"
      "Substitute in √3x − √8y = 0: √3 × (−(√3/√2)y) − √8y = 0\n"
      "−(3/√2)y − 2√2y = 0\n"
      "Multiply by √2: −3y − 4y = 0, so −7y = 0 and y = 0.\n"
      "Then x = −(√3/√2)(0) = 0.\n"
      "Solution: x = 0, y = 0.", rigor="Hard"),
q32_1("C10-3.2-Q1vi", "(vi) 3x/2 – 5y/3 = –2\nx/3 + y/2 = 13/6",
      "Clear fractions. Multiply the first by 6: 9x − 10y = −12.\n"
      "Multiply the second by 6: 2x + 3y = 13.\n"
      "From 2x + 3y = 13: x = (13 − 3y)/2.\n"
      "Substitute in 9x − 10y = −12: 9(13 − 3y)/2 − 10y = −12\n"
      "Multiply by 2: 117 − 27y − 20y = −24\n"
      "−47y = −141, so y = 3.\n"
      "Then x = (13 − 9)/2 = 2.\n"
      "Check: 3(2)/2 − 5(3)/3 = 3 − 5 = −2 and 2/3 + 3/2 = 4/6 + 9/6 = 13/6.\n"
      "Solution: x = 2, y = 3.", check=(9, -10, -12, 2, 3, 13, 2, 3), rigor="Hard"),

dict(id="C10-3.2-Q2", book=C10, ref="Exercise 3.2 Q2",
     restored="Solve 2x + 3y = 11 and 2x – 4y = – 24 and hence find the value of ‘m’ for which y = mx + 3.",
     restored_why="A fragment of Q1(v) lands inside this question in extraction; typed from page 33.",
     start="Solve 2x + 3y = 11 and 2x – 4y = – 24", end="3. Form the pair of linear equations for the following",
     sub=SUB, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="From 2x + 3y = 11: 2x = 11 − 3y.\n"
           "Substitute 2x in 2x − 4y = −24: (11 − 3y) − 4y = −24\n"
           "11 − 7y = −24\n"
           "−7y = −35, so y = 5.\n"
           "Then 2x = 11 − 15 = −4, so x = −2.\n"
           "Check: 2(−2) + 3(5) = 11 and 2(−2) − 4(5) = −24.\n"
           "Now put x = −2, y = 5 in y = mx + 3: 5 = −2m + 3\n"
           "−2m = 2, so m = −1.",
     check=(2, 3, 11, 2, -4, -24, -2, 5)),
]

Q323_LEAD = ("Form the pair of linear equations for the following problems and find their solution by substitution method.", "(i) The difference")

ITEMS += [
dict(id="C10-3.2-Q3i", book=C10, ref="Exercise 3.2 Q3(i)", lead=Q323_LEAD,
     start="The difference between two numbers is 26", end="(ii) The larger of two",
     sub=WORD + " · numbers", rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let the larger number be x and the smaller be y.\n"
           "Difference is 26: x − y = 26 … (1)\n"
           "One is three times the other: x = 3y … (2)\n"
           "Substitute (2) in (1): 3y − y = 26\n"
           "2y = 26, so y = 13.\n"
           "Then x = 3 × 13 = 39.\n"
           "Check: 39 − 13 = 26 and 39 = 3 × 13.\n"
           "The numbers are 39 and 13.",
     check=(1, -1, 26, 1, -3, 0, 39, 13)),
dict(id="C10-3.2-Q3ii", book=C10, ref="Exercise 3.2 Q3(ii)", lead=Q323_LEAD,
     start="The larger of two supplementary angles", end="(iii) The coach",
     sub=WORD + " · numbers", rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let the larger angle be x° and the smaller be y°.\n"
           "Supplementary angles add to 180°: x + y = 180 … (1)\n"
           "The larger exceeds the smaller by 18°: x = y + 18 … (2)\n"
           "Substitute (2) in (1): (y + 18) + y = 180\n"
           "2y = 162, so y = 81.\n"
           "Then x = 81 + 18 = 99.\n"
           "Check: 99 + 81 = 180 and 99 − 81 = 18.\n"
           "The angles are 99° and 81°.",
     check=(1, 1, 180, 1, -1, 18, 99, 81)),
dict(id="C10-3.2-Q3iii", book=C10, ref="Exercise 3.2 Q3(iii)", lead=Q323_LEAD,
     start="The coach of a cricket team buys 7 bats and 6 balls for ₹3800", end="(iv) The taxi charges",
     sub=WORD + " · money", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let one bat cost ₹x and one ball cost ₹y.\n"
           "7x + 6y = 3800 … (1)\n"
           "3x + 5y = 1750 … (2)\n"
           "From (2): x = (1750 − 5y)/3.\n"
           "Substitute in (1): 7(1750 − 5y)/3 + 6y = 3800\n"
           "Multiply by 3: 12250 − 35y + 18y = 11400\n"
           "−17y = −850, so y = 50.\n"
           "Then x = (1750 − 250)/3 = 500.\n"
           "Check: 7(500) + 6(50) = 3500 + 300 = 3800 and 3(500) + 5(50) = 1500 + 250 = 1750.\n"
           "A bat costs ₹500 and a ball costs ₹50.",
     check=(7, 6, 3800, 3, 5, 1750, 500, 50)),
dict(id="C10-3.2-Q3iv", book=C10, ref="Exercise 3.2 Q3(iv)", lead=Q323_LEAD,
     start="The taxi charges in a city consist of a fixed charge together with the charge for the distance covered. For a distance of 10 km, the charge paid is ₹105",
     end="(v) A fraction becomes",
     sub=WORD + " · fixed charge plus rate", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the fixed charge be ₹x and the charge per km be ₹y.\n"
           "10 km: x + 10y = 105 … (1)\n"
           "15 km: x + 15y = 155 … (2)\n"
           "From (1): x = 105 − 10y.\n"
           "Substitute in (2): 105 − 10y + 15y = 155\n"
           "5y = 50, so y = 10.\n"
           "Then x = 105 − 100 = 5.\n"
           "Fixed charge ₹5, charge per km ₹10.\n"
           "For 25 km: x + 25y = 5 + 250 = ₹255.",
     check=(1, 10, 105, 1, 15, 155, 5, 10)),
dict(id="C10-3.2-Q3v", book=C10, ref="Exercise 3.2 Q3(v)",
     restored="Form the pair of linear equations for the following problems and find their solution by substitution method.\n"
              "(v) A fraction becomes 9/11, if 2 is added to both the numerator and the denominator. If, 3 is added to both "
              "the numerator and the denominator it becomes 5/6. Find the fraction.",
     restored_why="Stacked fractions 9/11 and 5/6 lost in extraction; typed from page 33.",
     start="A fraction becomes", end="(vi) Five years hence",
     sub=WORD + " · fractions", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the fraction be x/y.\n"
           "(x + 2)/(y + 2) = 9/11, so 11(x + 2) = 9(y + 2), that is 11x − 9y = −4 … (1)\n"
           "(x + 3)/(y + 3) = 5/6, so 6(x + 3) = 5(y + 3), that is 6x − 5y = −3 … (2)\n"
           "From (2): x = (5y − 3)/6.\n"
           "Substitute in (1): 11(5y − 3)/6 − 9y = −4\n"
           "Multiply by 6: 55y − 33 − 54y = −24, so y = 9.\n"
           "Then x = (45 − 3)/6 = 7.\n"
           "Check: 9/11 = (7 + 2)/(9 + 2) and 10/12 = 5/6.\n"
           "The fraction is 7/9.",
     check=(11, -9, -4, 6, -5, -3, 7, 9)),
dict(id="C10-3.2-Q3vi", book=C10, ref="Exercise 3.2 Q3(vi)", lead=Q323_LEAD,
     start="Five years hence, the age of Jacob", end="3.3.2 Elimination Method",
     sub=WORD + " · ages", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let Jacob's present age be x years and his son's be y years.\n"
           "Five years hence: x + 5 = 3(y + 5), that is x − 3y = 10 … (1)\n"
           "Five years ago: x − 5 = 7(y − 5), that is x − 7y = −30 … (2)\n"
           "From (1): x = 3y + 10.\n"
           "Substitute in (2): 3y + 10 − 7y = −30\n"
           "−4y = −40, so y = 10.\n"
           "Then x = 30 + 10 = 40.\n"
           "Check: in 5 years 45 = 3 × 15; 5 years ago 35 = 7 × 5.\n"
           "Jacob is 40 and his son is 10.",
     check=(1, -3, 10, 1, -7, -30, 40, 10)),

dict(id="C10-EX8", book=C10, ref="Example 8",
     start="The ratio of incomes of two persons is 9 : 7", end="Solution : Let us denote the incomes",
     sub=ELIM, rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="book",
     steps="Let the incomes be ₹9x and ₹7x and the expenditures ₹4y and ₹3y.\n"
           "9x − 4y = 2000 … (1)\n"
           "7x − 3y = 2000 … (2)\n"
           "Step 1: Multiply (1) by 3 and (2) by 4 to make the coefficients of y equal:\n"
           "27x − 12y = 6000 … (3)\n"
           "28x − 12y = 8000 … (4)\n"
           "Step 2: Subtract (3) from (4): (28x − 27x) − (12y − 12y) = 8000 − 6000, so x = 2000.\n"
           "Step 3: Put x = 2000 in (1): 9(2000) − 4y = 2000, so y = 4000.\n"
           "The monthly incomes are ₹18,000 and ₹14,000.\n"
           "Verification: 18000 : 14000 = 9 : 7, and expenditures (18000 − 2000) : (14000 − 2000) = 16000 : 12000 = 4 : 3.",
     check=(9, -4, 2000, 7, -3, 2000, 2000, 4000)),
dict(id="C10-EX9", book=C10, ref="Example 9",
     restored="Use elimination method to find all possible solutions of the following pair of linear equations :\n2x + 3y = 8 (1)\n4x + 6y = 7 (2)",
     restored_why="Equation layout scrambled in extraction; typed from page 35.",
     start="Use elimination method to find all possible solutions", end="Solution : Step 1 : Multiply Equation (1) by 2",
     sub=ELIM, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="Step 1: Multiply (1) by 2 and (2) by 1 to make the coefficients of x equal:\n"
           "4x + 6y = 16 … (3)\n"
           "4x + 6y = 7 … (4)\n"
           "Step 2: Subtract (4) from (3): (4x − 4x) + (6y − 6y) = 16 − 7\n"
           "0 = 9, which is a false statement.\n"
           "So the pair of equations has no solution."),
dict(id="C10-EX10", book=C10, ref="Example 10",
     start="The sum of a two-digit number and the number obtained by reversing the digits is 66", end="Solution : Let the ten",
     sub=WORD + " · digits", rigor="Hard", qtype="Long answer", diagram=NONE, steps_by="book",
     steps="Let the ten's digit be x and the unit's digit be y. The number is 10x + y (e.g. 56 = 10(5) + 6).\n"
           "Reversed, the number is 10y + x.\n"
           "(10x + y) + (10y + x) = 66, so 11(x + y) = 66 and x + y = 6 … (1)\n"
           "The digits differ by 2: either x − y = 2 … (2) or y − x = 2 … (3)\n"
           "If x − y = 2, solving (1) and (2) by elimination gives x = 4, y = 2: the number is 42.\n"
           "If y − x = 2, solving (1) and (3) by elimination gives x = 2, y = 4: the number is 24.\n"
           "So there are two such numbers, 42 and 24.\n"
           "Verification: 42 + 24 = 66 and 4 − 2 = 2.",
     check=(1, 1, 6, 1, -1, 2, 4, 2)),
]

def q33_1(id_, part, steps, check, rigor="Medium"):
    return dict(id=id_, book=C10, ref="Exercise 3.3 Q1" + part.split(")")[0] + ")",
                restored="Solve the following pair of linear equations by the elimination method and the substitution method :\n" + part,
                restored_why="Two-column layout (and fractions in part iv) lost in extraction; typed from page 36.",
                start="Solve the following pair of linear equations by the elimination method and the substitution method",
                end="2. Form the pair of linear equations in the following problems",
                sub=ELIM, rigor=rigor, qtype="Short answer", diagram=NONE, steps_by="us", steps=steps, check=check)

ITEMS += [
q33_1("C10-3.3-Q1i", "(i) x + y = 5 and 2x – 3y = 4",
      "Elimination: multiply x + y = 5 by 3: 3x + 3y = 15.\n"
      "Add to 2x − 3y = 4: 5x = 19, so x = 19/5.\n"
      "Then y = 5 − 19/5 = 6/5.\n"
      "Substitution (to confirm): x = 5 − y, so 2(5 − y) − 3y = 4, 10 − 5y = 4, y = 6/5, x = 19/5.\n"
      "Check: 19/5 + 6/5 = 5 and 38/5 − 18/5 = 4.\n"
      "Solution: x = 19/5, y = 6/5.", check=(1, 1, 5, 2, -3, 4, "19/5", "6/5")),
q33_1("C10-3.3-Q1ii", "(ii) 3x + 4y = 10 and 2x – 2y = 2",
      "Elimination: multiply 2x − 2y = 2 by 2: 4x − 4y = 4.\n"
      "Add to 3x + 4y = 10: 7x = 14, so x = 2.\n"
      "Then 2(2) − 2y = 2, so y = 1.\n"
      "Substitution (to confirm): from 2x − 2y = 2, x = y + 1; then 3(y + 1) + 4y = 10, 7y = 7, y = 1, x = 2.\n"
      "Check: 6 + 4 = 10 and 4 − 2 = 2.\n"
      "Solution: x = 2, y = 1.", check=(3, 4, 10, 2, -2, 2, 2, 1), rigor="Easy"),
q33_1("C10-3.3-Q1iii", "(iii) 3x – 5y – 4 = 0 and 9x = 2y + 7",
      "Write both in the form ax + by = c: 3x − 5y = 4 and 9x − 2y = 7.\n"
      "Elimination: multiply the first by 3: 9x − 15y = 12.\n"
      "Subtract 9x − 2y = 7: −13y = 5, so y = −5/13.\n"
      "Then 3x = 4 + 5y = 4 − 25/13 = 27/13, so x = 9/13.\n"
      "Substitution (to confirm): x = (4 + 5y)/3; 9(4 + 5y)/3 − 2y = 7, 12 + 15y − 2y = 7, y = −5/13.\n"
      "Check: 3(9/13) − 5(−5/13) = 27/13 + 25/13 = 4.\n"
      "Solution: x = 9/13, y = −5/13.", check=(3, -5, 4, 9, -2, 7, "9/13", "-5/13"), rigor="Hard"),
q33_1("C10-3.3-Q1iv", "(iv) x/2 + 2y/3 = –1 and x – y/3 = 3",
      "Clear fractions. Multiply the first by 6: 3x + 4y = −6.\n"
      "Multiply the second by 3: 3x − y = 9.\n"
      "Elimination: subtract: 5y = −15, so y = −3.\n"
      "Then 3x − (−3) = 9, so x = 2.\n"
      "Substitution (to confirm): from 3x − y = 9, y = 3x − 9; 3x + 4(3x − 9) = −6, 15x = 30, x = 2, y = −3.\n"
      "Check: 2/2 + 2(−3)/3 = 1 − 2 = −1 and 2 − (−3)/3 = 2 + 1 = 3.\n"
      "Solution: x = 2, y = −3.", check=(3, 4, -6, 3, -1, 9, 2, -3), rigor="Hard"),
]

Q332_LEAD = ("Form the pair of linear equations in the following problems, and find their solutions (if they exist) by the elimination method :", "(i) If we add 1")

ITEMS += [
dict(id="C10-3.3-Q2i", book=C10, ref="Exercise 3.3 Q2(i)",
     restored="Form the pair of linear equations in the following problems, and find their solutions (if they exist) by the elimination method :\n"
              "(i) If we add 1 to the numerator and subtract 1 from the denominator, a fraction reduces to 1. It becomes 1/2 "
              "if we only add 1 to the denominator. What is the fraction?",
     restored_why="Stacked fraction 1/2 lost in extraction; typed from page 36.",
     start="If we add 1 to the numerator and subtract 1 from the denominator", end="(ii) Five years ago, Nuri",
     sub=WORD + " · fractions", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the fraction be x/y.\n"
           "(x + 1)/(y − 1) = 1, so x + 1 = y − 1, that is x − y = −2 … (1)\n"
           "x/(y + 1) = 1/2, so 2x = y + 1, that is 2x − y = 1 … (2)\n"
           "Subtract (1) from (2): x = 3.\n"
           "Then 3 − y = −2, so y = 5.\n"
           "Check: (3 + 1)/(5 − 1) = 1 and 3/(5 + 1) = 1/2.\n"
           "The fraction is 3/5.",
     check=(1, -1, -2, 2, -1, 1, 3, 5)),
dict(id="C10-3.3-Q2ii", book=C10, ref="Exercise 3.3 Q2(ii)", lead=Q332_LEAD,
     start="Five years ago, Nuri was thrice as old as Sonu", end="(iii) The sum of the digits",
     sub=WORD + " · ages", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let Nuri's present age be x years and Sonu's be y years.\n"
           "Five years ago: x − 5 = 3(y − 5), that is x − 3y = −10 … (1)\n"
           "Ten years later: x + 10 = 2(y + 10), that is x − 2y = 10 … (2)\n"
           "Subtract (1) from (2): y = 20.\n"
           "Then x = 2(20) + 10 = 50.\n"
           "Check: five years ago 45 = 3 × 15; ten years later 60 = 2 × 30.\n"
           "Nuri is 50 and Sonu is 20.",
     check=(1, -3, -10, 1, -2, 10, 50, 20)),
dict(id="C10-3.3-Q2iii", book=C10, ref="Exercise 3.3 Q2(iii)", lead=Q332_LEAD,
     start="The sum of the digits of a two-digit number is 9. Also, nine times", end="(iv) Meena went",
     sub=WORD + " · digits", rigor="Hard", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the ten's digit be x and the unit's digit be y. The number is 10x + y; reversed, it is 10y + x.\n"
           "Sum of digits: x + y = 9 … (1)\n"
           "9(10x + y) = 2(10y + x), so 90x + 9y = 20y + 2x, that is 88x − 11y = 0, or 8x − y = 0 … (2)\n"
           "Add (1) and (2): 9x = 9, so x = 1.\n"
           "Then y = 9 − 1 = 8.\n"
           "The number is 18.\n"
           "Check: 9 × 18 = 162 and 2 × 81 = 162.",
     check=(1, 1, 9, 8, -1, 0, 1, 8)),
dict(id="C10-3.3-Q2iv", book=C10, ref="Exercise 3.3 Q2(iv)", lead=Q332_LEAD,
     start="Meena went to a bank to withdraw", end="(v) A lending library",
     sub=WORD + " · money", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the number of ₹50 notes be x and of ₹100 notes be y.\n"
           "Number of notes: x + y = 25 … (1)\n"
           "Total value: 50x + 100y = 2000, that is x + 2y = 40 … (2)\n"
           "Subtract (1) from (2): y = 15.\n"
           "Then x = 25 − 15 = 10.\n"
           "Check: 10 + 15 = 25 notes and 50(10) + 100(15) = 500 + 1500 = ₹2000.\n"
           "Meena got 10 notes of ₹50 and 15 notes of ₹100.",
     check=(1, 1, 25, 50, 100, 2000, 10, 15)),
dict(id="C10-3.3-Q2v", book=C10, ref="Exercise 3.3 Q2(v)", lead=Q332_LEAD,
     start="A lending library has a fixed charge for the first three days", end="3.4 Summary",
     sub=WORD + " · fixed charge plus rate", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the fixed charge (first three days) be ₹x and the charge for each extra day be ₹y.\n"
           "Seven days means 4 extra days: x + 4y = 27 … (1)\n"
           "Five days means 2 extra days: x + 2y = 21 … (2)\n"
           "Subtract (2) from (1): 2y = 6, so y = 3.\n"
           "Then x = 21 − 6 = 15.\n"
           "Check: 15 + 12 = 27 and 15 + 6 = 21.\n"
           "Fixed charge ₹15; each extra day ₹3.",
     check=(1, 4, 27, 1, 2, 21, 15, 3)),

# ───────────────────────── NCERT Ganita Manjari Grade 9, Chapter 13 ─────────────────────────
# Questions that repeat a Class 10 question with the same numbers are not listed again;
# build.py adds "Also in Ganita Manjari …" to those rows from ALSO_IN below.

dict(id="G9-13.1-Q1", book=G9, ref="Exercise Set 13.1 Q1",
     restored="Write a linear equation in two variables in which a = 3, b = 0 and c = – 1/5.",
     restored_why="Stacked fraction 1/5 lost in extraction; typed from page 87.",
     start="Write a linear equation in two variables in which a = 3", end="Complete the following table",
     sub=STD, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="The standard form is ax + by + c = 0.\n"
           "Put a = 3, b = 0, c = −1/5: 3x + 0·y − 1/5 = 0.\n"
           "So the equation is 3x + 0y − 1/5 = 0 (equivalently 15x − 1 = 0)."),
dict(id="G9-13.1-Q2", book=G9, ref="Exercise Set 13.1 Q2",
     restored="Complete the following table after expressing the given linear equations in standard form.\n"
              "Columns: Linear equation in two variables | Standard Form | Coefficient of x | Coefficient of y | Constant term\n"
              "Rows: y – 15 = 2x; 3y – 2x = 0; 5x = 3y; x = 8; 3y = 1",
     restored_why="Table layout lost in extraction; typed from page 87.",
     start="Complete the following table after expressing", end="(i) The cost of a notebook",
     sub=STD, rigor="Easy", qtype="Table to complete", diagram=NONE, steps_by="us",
     steps="Move every term to the left side so the right side is 0.\n"
           "y − 15 = 2x → 2x − y + 15 = 0: coefficient of x 2, of y −1, constant 15.\n"
           "3y − 2x = 0 → −2x + 3y + 0 = 0: coefficient of x −2, of y 3, constant 0.\n"
           "5x = 3y → 5x − 3y + 0 = 0: coefficient of x 5, of y −3, constant 0.\n"
           "x = 8 → x + 0y − 8 = 0: coefficient of x 1, of y 0, constant −8.\n"
           "3y = 1 → 0x + 3y − 1 = 0: coefficient of x 0, of y 3, constant −1.\n"
           "(Multiplying a whole equation by −1 is also correct, if all signs change together.)"),
dict(id="G9-13.1-Q3i", book=G9, ref="Exercise Set 13.1 Q3(i)",
     start="The cost of a notebook is twice the cost of a pen.", end="(ii) In a one-day International",
     sub=ONE, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Test with a sample value. Suppose a pen costs ₹10.\n"
           "Then a notebook, which costs twice as much, costs ₹20.\n"
           "Charlie's t = 2p gives t = 2 × 10 = 20. Correct.\n"
           "Meera's p = 2t would need 10 = 2 × 20 = 40. Wrong.\n"
           "So Charlie's representation t = 2p is correct."),
dict(id="G9-13.1-Q3ii", book=G9, ref="Exercise Set 13.1 Q3(ii)",
     start="In a one-day International Cricket match", end="13.2 Solution of Linear Equation",
     sub=ONE, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let one batsman score x runs and the other y runs.\n"
           "Together they scored 176 runs, so x + y = 176.\n"
           "Yes, Manisha's representation is correct."),
dict(id="G9-13.2-Q3", book=G9, ref="Exercise Set 13.2 Q3",
     start="In the equations given below, m and n are unknown constants", end="4. Find two solutions which lie",
     sub=RATIO, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="(2, −1) satisfies both equations, so put x = 2 and y = −1 in each.\n"
           "2m(2) + 3(−1) = 7, so 4m − 3 = 7 and 4m = 10, giving m = 5/2.\n"
           "4(2) + n(−1) = −10, so 8 − n = −10, giving n = 18.\n"
           "Answer: m = 5/2, n = 18."),
dict(id="G9-13.2-Q7i", book=G9, ref="Exercise Set 13.2 Q7(i)",
     start="Compare the solutions of the equations 3x + 4y = 7", end="(ii) Show that the equations",
     sub=RATIO, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Multiply 3x + 4y = 7 by 2: 6x + 8y = 14, which is the second equation.\n"
           "If (x, y) makes 3x + 4y equal to 7, then 6x + 8y = 2(3x + 4y) = 14, so it solves the second too.\n"
           "If (x, y) makes 6x + 8y equal to 14, dividing by 2 gives 3x + 4y = 7, so it solves the first too.\n"
           "Example: (1, 1) solves both: 3 + 4 = 7 and 6 + 8 = 14.\n"
           "So both equations have the same set of solutions."),
dict(id="G9-13.2-Q7ii", book=G9, ref="Exercise Set 13.2 Q7(ii)",
     start="Show that the equations ax + by = c and kax + kby = kc", end="13.3 Slope-intercept form",
     sub=RATIO, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Suppose (x, y) solves ax + by = c.\n"
           "Multiply both sides by k: kax + kby = kc. So (x, y) solves the second equation.\n"
           "Now suppose (x, y) solves kax + kby = kc.\n"
           "Since k ≠ 0, divide both sides by k: ax + by = c. So (x, y) solves the first equation.\n"
           "Every solution of one is a solution of the other, so they have the same set of solutions."),
dict(id="G9-13.4-PARATHA", book=G9, ref="§13.4 Think and Reflect",
     start="The cost of one paratha and 2 bowls of dahi is", end="Do you remember Rakesh",
     sub=WORD + " · money", rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let one paratha cost ₹p and one bowl of dahi ₹d.\n"
           "p + 2d = 90 … (1)\n"
           "2p + 7d = 260 … (2)\n"
           "From (1): p = 90 − 2d.\n"
           "Substitute in (2): 2(90 − 2d) + 7d = 260, so 180 + 3d = 260 and d = 80/3.\n"
           "Then p = 90 − 160/3 = 110/3.\n"
           "So a paratha costs ₹110/3 (about ₹36.67) and a bowl of dahi ₹80/3 (about ₹26.67).\n"
           "Note: the book's numbers do not give whole rupees.",
     check=(1, 2, 90, 2, 7, 260, "110/3", "80/3")),
dict(id="G9-13.4-RAKESH", book=G9, ref="§13.4 Rakesh's puzzle",
     start="Do you remember Rakesh’s puzzle", end="We solved the problem by making a table",
     sub=FORM, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="If the two numbers are x and y, we get the equations x + y = 25 and x − y = 11.\n"
           "(The book's table of trials finds 18 and 7: 18 + 7 = 25 and 18 − 7 = 11.)",
     check=(1, 1, 25, 1, -1, 11, 18, 7)),
dict(id="G9-13.4-EXHIBITION", book=G9, ref="§13.4 Science exhibition",
     start="A science exhibition charges an entry fee", end="If the cost of one adult ticket",
     sub=FORM, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="If the cost of one adult ticket is ₹x and one child ticket is ₹y, then:\n"
           "2x + 3y = 600, 3x + 2y = 700.\n"
           "(Solving, which the book leaves for later: adding gives 5x + 5y = 1300, so x + y = 260; subtracting gives x − y = 100; so x = 180, y = 80.)",
     check=(2, 3, 600, 3, 2, 700, 180, 80)),
]

Q134_LEAD = ("Given below are some everyday situations. Construct a pair of linear equations in two variables for each situation:", "1. On two different days")

ITEMS += [
dict(id="G9-13.4-Q1", book=G9, ref="Exercise Set 13.4 Q1", lead=Q134_LEAD,
     start="On two different days a family buys movie tickets", end="2. Two friends, Sahil",
     sub=FORM, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="One ticket costs ₹x and one snack box ₹y.\n"
           "First day: 2 tickets and 3 snack boxes cost ₹850: 2x + 3y = 850.\n"
           "Second day: 4 tickets and 1 snack box cost ₹1100: 4x + y = 1100.\n"
           "(If solved: x = 245, y = 120.)",
     check=(2, 3, 850, 4, 1, 1100, 245, 120)),
dict(id="G9-13.4-Q2", book=G9, ref="Exercise Set 13.4 Q2", lead=Q134_LEAD,
     start="Two friends, Sahil and Meena, travelled by taxi.", end="3. In a sports meet",
     sub=FORM, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="The fixed charge is ₹x and the charge per km is ₹y.\n"
           "Sahil: fixed charge plus 6 km: x + 6y = 122.\n"
           "Meena: fixed charge plus 8 km: x + 8y = 160.\n"
           "(If solved: x = 8, y = 19.)",
     check=(1, 6, 122, 1, 8, 160, 8, 19)),
dict(id="G9-13.4-Q3", book=G9, ref="Exercise Set 13.4 Q3", lead=Q134_LEAD,
     start="In a sports meet, tickets for adults cost", end="13.5 Finding Solutions",
     sub=FORM, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="x adult tickets and y children's tickets were sold.\n"
           "Number of people: x + y = 200.\n"
           "Money collected: 150x + 100y = 25000 (or 3x + 2y = 500 after dividing by 50).\n"
           "(If solved: x = 100, y = 100.)",
     check=(1, 1, 200, 150, 100, 25000, 100, 100)),
dict(id="G9-EX8", book=G9, ref="Example 8",
     start="If two angles of a triangle are x° and y° with y = 4x", end="The three angles of the triangle are",
     sub=SUB, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="book",
     steps="The three angles of the triangle are x°, y° and 50°.\n"
           "Using the angle sum property: x + y + 50 = 180 … (1)\n"
           "Also y = 4x … (2)\n"
           "Substitute (2) in (1): x + 4x + 50 = 180\n"
           "5x = 130, so x = 26°.\n"
           "Therefore y = 4x = 104°.",
     check=(1, 1, 130, -4, 1, 0, 26, 104)),
dict(id="G9-13.5-TR-10x", book=G9, ref="§13.5 Think and Reflect",
     start="How many solutions are there to the equations 10x – 5y = 20 and 4x – 2y = 8?", end="Give 3 more examples",
     sub=RATIO, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Compare the ratios: a1/a2 = 10/4 = 5/2, b1/b2 = −5/−2 = 5/2, c1/c2 = 20/8 = 5/2.\n"
           "All three are equal, so both equations describe the same line.\n"
           "(Both simplify to 2x − y = 4.)\n"
           "There are infinitely many solutions."),
dict(id="G9-13.6-PAIRS", book=G9, ref="§13.6 Pairs 1–4",
     start="Consider the following pairs of linear equations in two variables. Pair 1", end="Think and Reflect How do we find solutions",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="us",
     steps="Pair 1: 2x + y = 6 → (0, 6), (3, 0); x − y = 2 → (2, 0), (0, −2). The lines meet at (8/3, 2/3): a unique solution.\n"
           "Pair 2: x + y = 4 → (0, 4), (4, 0); 2x + 2y = 8 is the same line. Coincident: infinitely many solutions.\n"
           "Pair 3: 3x − 2y = 6 → (2, 0), (0, −3); 6x − 4y = 12 is the same line. Coincident: infinitely many solutions.\n"
           "Pair 4: x − 2y = 4 → (4, 0), (0, −2); 2x − 4y = 6 → (3, 0), (0, −1.5). Same slope, different lines: parallel, no solution.",
     check=(2, 1, 6, 1, -1, 2, "8/3", "2/3")),
dict(id="G9-13.5-Q1i", book=G9, ref="Exercise Set 13.5 Q1(i)",
     lead=("Form a pair of linear equations for each of the following problems and find their solutions.", "(i) The sum of two integers"),
     start="The sum of two integers is +5 and their difference is –21", end="(ii) The difference between two numbers",
     sub=WORD + " · numbers", rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let the integers be x and y, with x − y = −21.\n"
           "x + y = 5 … (1)\n"
           "x − y = −21 … (2)\n"
           "Add (1) and (2): 2x = −16, so x = −8.\n"
           "Then y = 5 − (−8) = 13.\n"
           "Check: −8 + 13 = 5 and −8 − 13 = −21.\n"
           "The integers are −8 and 13.",
     check=(1, 1, 5, 1, -1, -21, -8, 13)),
dict(id="G9-13.5-Q1iii", book=G9, ref="Exercise Set 13.5 Q1(iii)",
     lead=("Form a pair of linear equations for each of the following problems and find their solutions.", "(i) The sum of two integers"),
     start="The coach of a cricket team buys 7 bats and 6 balls for ₹8880", end="(iv) The taxi charges",
     sub=WORD + " · money", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let one bat cost ₹x and one ball ₹y.\n"
           "7x + 6y = 8880 … (1)\n"
           "3x + 5y = 4000 … (2)\n"
           "Multiply (1) by 5 and (2) by 6: 35x + 30y = 44400 and 18x + 30y = 24000.\n"
           "Subtract: 17x = 20400, so x = 1200.\n"
           "Then 5y = 4000 − 3600 = 400, so y = 80.\n"
           "Check: 7(1200) + 6(80) = 8400 + 480 = 8880 and 3(1200) + 5(80) = 3600 + 400 = 4000.\n"
           "A bat costs ₹1200 and a ball ₹80.",
     check=(7, 6, 8880, 3, 5, 4000, 1200, 80)),
dict(id="G9-13.5-Q1iv", book=G9, ref="Exercise Set 13.5 Q1(iv)",
     lead=("Form a pair of linear equations for each of the following problems and find their solutions.", "(i) The sum of two integers"),
     start="The taxi charges in a city consist of a fixed charge together with the charge for the distance covered for every km",
     end="(v) A fraction becomes equal",
     sub=WORD + " · fixed charge plus rate", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the fixed charge be ₹x and the charge per km ₹y.\n"
           "10 km: x + 10y = 155 … (1)\n"
           "15 km: x + 15y = 220 … (2)\n"
           "Subtract (1) from (2): 5y = 65, so y = 13.\n"
           "Then x = 155 − 130 = 25.\n"
           "Fixed charge ₹25, charge per km ₹13.\n"
           "For 25 km: 25 + 25 × 13 = 25 + 325 = ₹350.",
     check=(1, 10, 155, 1, 15, 220, 25, 13)),
dict(id="G9-13.5-Q7", book=G9, ref="Exercise Set 13.5 Q7",
     restored="Here is a problem that was posed by Mahāvīrāchārya in Gaṇita sāra saṅgraha (c. 850 CE).\n"
              "The price of 9 citrons and 7 fragrant wood-apples taken together is 107; and the price of 7 citrons and 9 "
              "fragrant wood-apples taken together is 101.\n"
              "O mathematician, tell me quickly the price of each citron and of each fragrant wood-apple.",
     restored_why="Decorative first letters (H, O) lost in extraction; typed from page 118. The book's hint is left out.",
     start="The price of 9 citrons and 7 fragrant wood-apples", end="(Hint:",
     sub=ELIM, rigor="Medium", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Let one citron cost x and one wood-apple y.\n"
           "9x + 7y = 107 … (1)\n"
           "7x + 9y = 101 … (2)\n"
           "Add (1) and (2): 16x + 16y = 208, so x + y = 13 … (3)\n"
           "Subtract (2) from (1): 2x − 2y = 6, so x − y = 3 … (4)\n"
           "Add (3) and (4): 2x = 16, so x = 8. Then y = 13 − 8 = 5.\n"
           "Check: 9(8) + 7(5) = 72 + 35 = 107 and 7(8) + 9(5) = 56 + 45 = 101.\n"
           "A citron costs 8 and a wood-apple costs 5.",
     check=(9, 7, 107, 7, 9, 101, 8, 5)),
dict(id="G9-END-Q3", book=G9, ref="End-of-Chapter Q3",
     start="Solve the following system of equations graphically: 2x + y = 6", end="4. Find the point of intersection",
     sub=GRAPH, rigor="Medium", qtype="Graph", diagram=TWO_LINES, steps_by="us",
     steps="Points on 2x + y = 6: (0, 6), (3, 0).\n"
           "Points on 2x − y − 2 = 0, that is y = 2x − 2: (0, −2), (1, 0).\n"
           "Plot both lines on the same graph.\n"
           "They meet at (2, 2).\n"
           "Check: 2(2) + 2 = 6 and 2(2) − 2 − 2 = 0.\n"
           "Solution: x = 2, y = 2.",
     check=(2, 1, 6, 2, -1, 2, 2, 2)),
dict(id="G9-END-Q6", book=G9, ref="End-of-Chapter Q6",
     start="A person is choosing between two mobile plans.", end="7. How many lines exist",
     sub=WORD + " · fixed charge plus rate", rigor="Medium", qtype="Long answer", diagram=TWO_LINES, steps_by="us",
     steps="Let m be the minutes of calling and C the monthly cost in ₹.\n"
           "Plan A: C = 50 + 0.20m. Plan B: C = 30 + 0.30m.\n"
           "Same cost when 50 + 0.20m = 30 + 0.30m, so 20 = 0.10m and m = 200 minutes.\n"
           "At 200 minutes both cost 50 + 40 = ₹90.\n"
           "Above 200 minutes, Plan A is cheaper (its per-minute rate is lower).\n"
           "Below 200 minutes, Plan B is cheaper (its monthly fee is lower).",
     check=("-1/5", 1, 50, "-3/10", 1, 30, 200, 90)),
dict(id="G9-END-Q8", book=G9, ref="End-of-Chapter Q8",
     start="For what values of p does the pair of equations given below have a unique solution?", end="9. Find the values of a and b",
     sub=RATIO, rigor="Easy", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="A unique solution needs a1/a2 ≠ b1/b2.\n"
           "a1/a2 = 4/2 = 2 and b1/b2 = p/2.\n"
           "So we need p/2 ≠ 2, that is p ≠ 4.\n"
           "The pair has a unique solution for every value of p except 4."),
dict(id="G9-END-Q9", book=G9, ref="End-of-Chapter Q9",
     start="Find the values of a and b for which the following system of equations has infinitely many solutions", end="10. Find the value of ‘k’",
     sub=RATIO, rigor="Hard", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Infinitely many solutions need a1/a2 = b1/b2 = c1/c2.\n"
           "Write both as ax + by = c: (a + b)x − 2by = 5a + 2b + 1 and 3x − y = 14.\n"
           "(a + b)/3 = (−2b)/(−1) = (5a + 2b + 1)/14.\n"
           "From the first two: a + b = 6b, so a = 5b.\n"
           "From the last two: 2b = (5a + 2b + 1)/14, so 28b = 5a + 2b + 1.\n"
           "Put a = 5b: 28b = 25b + 2b + 1, so b = 1.\n"
           "Then a = 5.\n"
           "Check: 6x − 2y = 28 is 2 × (3x − y = 14)."),
dict(id="G9-END-Q10", book=G9, ref="End-of-Chapter Q10",
     start="Find the value of ‘k’ for which the following system of equations represents a pair of coincident lines", end="11. (i) Robot 1",
     sub=RATIO, rigor="Hard", qtype="Short answer", diagram=NONE, steps_by="us",
     steps="Coincident lines need a1/a2 = b1/b2 = c1/c2.\n"
           "1/(k − 1) = 2/(k + 1) = 3/(k + 3).\n"
           "From 1/(k − 1) = 2/(k + 1): k + 1 = 2k − 2, so k = 3.\n"
           "Check the third ratio with k = 3: 1/2, 2/4 = 1/2, 3/6 = 1/2. All equal.\n"
           "k = 3."),
dict(id="G9-END-Q11i", book=G9, ref="End-of-Chapter Q11(i)",
     start="Robot 1 starts from the origin and traces a path", end="(ii) Robot 1 starts from (3, 0)",
     sub=GRAPH, rigor="Hard", qtype="Long answer", diagram=TWO_LINES, steps_by="us",
     steps="Robot 1 goes 3 right and 4 up each time, from (0, 0): its turning points are (3k, 4k), on the line y = (4/3)x.\n"
           "Robot 2 goes 1 right and 2 up each time, from (10, 0): its turning points are (10 + j, 2j), on the line y = 2(x − 10).\n"
           "Solve the pair: 4x − 3y = 0 and 2x − y = 20.\n"
           "From the second, y = 2x − 20. Substitute: 4x − 3(2x − 20) = 0, so −2x + 60 = 0 and x = 30.\n"
           "Then y = 40.\n"
           "(30, 40) is a turning point of both paths (k = 10 and j = 20), so the paths meet at (30, 40).",
     check=(4, -3, 0, 2, -1, 20, 30, 40)),
dict(id="G9-END-Q12", book=G9, ref="End-of-Chapter Q12",
     start="At a certain time, Jacob notices that his digital watch reads", end="*13. The sum of the digits",
     sub=WORD, rigor="Hard", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="The first reading is a minutes after 2:00. Fifteen minutes later it is b minutes after 3:00.\n"
           "So a + 15 = 60 + b, that is a − b = 45 … (1)\n"
           "a is six times b: a = 6b … (2)\n"
           "Substitute (2) in (1): 6b − b = 45, so b = 9.\n"
           "Then a = 54.\n"
           "The second look was 9 minutes after 3, that is 3:09.\n"
           "(We read 'six times greater than b' as a = 6b.)",
     check=(1, -1, 45, 1, -6, 0, 54, 9)),
dict(id="G9-END-Q13", book=G9, ref="End-of-Chapter Q13",
     start="The sum of the digits of a two-digit number is 15.", end="*14. In a cyclic quadrilateral",
     sub=WORD + " · digits", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the ten's digit be x and the unit's digit be y. The number is 10x + y.\n"
           "x + y = 15 … (1)\n"
           "Interchanged, it is 10y + x, which exceeds the number by 9: (10y + x) − (10x + y) = 9, so y − x = 1 … (2)\n"
           "Add (1) and (2): 2y = 16, so y = 8. Then x = 7.\n"
           "The number is 78.\n"
           "Check: 7 + 8 = 15 and 87 − 78 = 9.",
     check=(1, 1, 15, -1, 1, 1, 7, 8)),
dict(id="G9-END-Q15", book=G9, ref="End-of-Chapter Q15",
     start="A train moving with uniform speed for a certain distance", end="*16. The age of a father",
     sub=WORD + " · speed", rigor="Hard", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the speed be v km/h and the time t hours. Distance = vt.\n"
           "Faster by 6 km/h, 6 hours less: (v + 6)(t − 6) = vt.\n"
           "Expand: vt − 6v + 6t − 36 = vt, so −6v + 6t = 36, that is t − v = 6 … (1)\n"
           "Slower by 4 km/h, 6 hours more: (v − 4)(t + 6) = vt.\n"
           "Expand: vt + 6v − 4t − 24 = vt, so 6v − 4t = 24, that is 3v − 2t = 12 … (2)\n"
           "From (1): t = v + 6. Substitute in (2): 3v − 2v − 12 = 12, so v = 24.\n"
           "Then t = 30, and the distance is 24 × 30 = 720 km.\n"
           "Check: 30 km/h takes 24 h (6 less); 20 km/h takes 36 h (6 more).",
     check=(-1, 1, 6, 3, -2, 12, 24, 30)),
dict(id="G9-END-Q16", book=G9, ref="End-of-Chapter Q16",
     start="The age of a father is equal to the sum of the ages of his four children.", end="Chapter Summary",
     sub=WORD + " · ages", rigor="Medium", qtype="Long answer", diagram=NONE, steps_by="us",
     steps="Let the father's age be x years and the sum of the children's ages be y years.\n"
           "Now: x = y … (1)\n"
           "In 20 years each of the four children is 20 years older, so their sum grows by 80: y + 80 = 2(x + 20) … (2)\n"
           "Substitute (1) in (2): x + 80 = 2x + 40, so x = 40.\n"
           "The father is 40 years old.\n"
           "Check: in 20 years the children's sum is 120 and the father is 60; 120 = 2 × 60.",
     check=(1, -1, 0, 2, -1, 40, 40, 40)),
]

# Ganita Manjari repeats these Class 10 questions with the same numbers.
ALSO_IN = {
    "C10-3.1-Q1i": "Ganita Manjari Exercise Set 13.5 Q2 (says Grade 9)",
    "C10-3.1-Q1ii": "Ganita Manjari Exercise Set 13.5 Q8",
    "C10-3.1-Q2i": "Ganita Manjari Exercise Set 13.5 Q3(i)",
    "C10-3.1-Q2ii": "Ganita Manjari Exercise Set 13.5 Q3(ii)",
    "C10-3.1-Q2iii": "Ganita Manjari Exercise Set 13.5 Q3(iii)",
    "C10-3.1-Q4i": "Ganita Manjari Exercise Set 13.5 Q4(i)",
    "C10-3.1-Q4ii": "Ganita Manjari Exercise Set 13.5 Q4(ii)",
    "C10-3.1-Q4iii": "Ganita Manjari Exercise Set 13.5 Q4(iii)",
    "C10-3.1-Q4iv": "Ganita Manjari Exercise Set 13.5 Q4(iv)",
    "C10-3.1-Q5": "Ganita Manjari Exercise Set 13.5 Q5",
    "C10-3.1-Q6i": "Ganita Manjari Exercise Set 13.5 Q6",
    "C10-3.1-Q6ii": "Ganita Manjari Exercise Set 13.5 Q6",
    "C10-3.1-Q6iii": "Ganita Manjari Exercise Set 13.5 Q6",
    "C10-EX1": "Ganita Manjari Example 11",
    "C10-EX4": "Ganita Manjari Example 7",
    "C10-EX6": "Ganita Manjari Example 13 (erasers and A4 sheets, solved by graph)",
    "C10-EX7": "Ganita Manjari Example 12 (solved by ratios and graph)",
    "C10-EX8": "Ganita Manjari Example 9",
    "C10-EX10": "Ganita Manjari Example 10 (gives only 42)",
    "C10-3.2-Q3i": "Ganita Manjari Exercise Set 13.5 Q1(ii)",
    "C10-3.2-Q3v": "Ganita Manjari Exercise Set 13.5 Q1(v)",
    "C10-3.3-Q2i": "Ganita Manjari Exercise Set 13.5 Q1(vi)",
    "C10-3.3-Q2ii": "Ganita Manjari Exercise Set 13.5 Q1(vii)",
    "C10-3.3-Q2iii": "Ganita Manjari Exercise Set 13.5 Q1(viii)",
    "C10-3.3-Q2iv": "Ganita Manjari Exercise Set 13.5 Q1(ix)",
    "C10-3.3-Q2v": "Ganita Manjari Exercise Set 13.5 Q1(x)",
}
