# Plan for a new recta patró (standard curve) for IgG

Recta patró is Catalan for standard curve: a set of known IgG amounts run on a gel, used to turn band darkness into nanograms.
IgG is immunoglobulin G, the antibody. SN means supernatant, the liquid taken from the cell culture. ng is a nanogram.
SDS PAGE is the gel method (sodium dodecyl sulfate polyacrylamide gel electrophoresis).

## What the old curve told us

From the control gel `PROTEIN_GEL_10232026_2ndtry.csv` (95 to 1000 ng, duplicates):

* Between 95 and 391 ng the response is steady: the slope in log log space is 1.2 to 1.5.
* Above about 400 ng it bends: the slope drops to 0.8 to 0.9. At 625 ng the band reads 83% of what was loaded, and at 1000 ng 72%.
* The lane to lane scatter is about 15% (one standard deviation). That is high, and it is why the old test could not see the bend.
* The lowest amount, 95 ng, already reads a little low, which is the detection floor starting to show.

So the working window is roughly 100 to 400 ng, only about 4 fold wide. The new curve has to find its edges properly, not assume them.

## Decisions to make before touching a gel

1. One gel condition for everything: reduced or not reduced. Write it down. IgG not reduced runs near 150 kDa. Reduced, it splits into heavy chain (about 50 kDa) and light chain (about 25 kDa). Controls and samples must use the same condition and the same band.
2. One loading volume for controls and samples, for example 11.25 µL (microlitres). Change the concentration to change the amount, never the volume.
3. One imaging routine: same stain time, same destain time, same exposure, same software settings. Use the background corrected band volume ("Local Bg. Corr. Vol.") for every lane.
4. The IgG position is set from the marker on each gel (automatic Rf, not typed by hand). Rf is how far a band ran compared with the gel length.

## The standard

* Purified IgG of known concentration. Check it by absorbance at 280 nm (an IgG solution of 1 mg/mL reads about 1.4), or use a certified standard. A wrong stock concentration shifts every number you will ever report, so this is worth ten minutes.
* Diluted in mock SN (supernatant from cells that do not make the antibody, same medium, same harvest time), not in plain buffer. Medium proteins change background and staining, and your samples sit in that matrix.

## Amounts (6 amounts, steps of 1.6 fold, 61 to 640 ng)

For 11.25 µL loaded per lane:

* 640 ng needs 56.9 mg/L
* 400 ng needs 35.6 mg/L
* 250 ng needs 22.2 mg/L
* 156 ng needs 13.9 mg/L
* 98 ng needs 8.7 mg/L
* 61 ng needs 5.4 mg/L

Why this range: it covers the known good part (100 to 400 ng), puts one amount below it to find the floor, and one above it (640 ng) to show the bend again. 1000 ng is dropped, because we already know it is saturated.

Recipe, one master series for all gels:

1. Make 400 µL of the 640 ng tube (56.9 mg/L) in mock SN.
2. Take 250 µL of it, add 150 µL mock SN. That is the 400 ng tube (a 1.6 fold step: 5 parts into 3 parts of diluent). Mix well.
3. Repeat from each new tube down to 61 ng. Each tube ends with 400 µL.
4. Aliquot and freeze, so every gel gets the same material and gel to gel differences are the gel, not the preparation.
5. Later, make one fully independent preparation to measure preparation error.

## Gel layout (15 lanes)

* Lane 1: size marker.
* Lanes 2 to 7: the 6 amounts, high to low.
* Lanes 8 to 13: the same 6 amounts again, low to high. Reversing the order keeps edge effects from lining up with one amount.
* Lane 14: mock SN, same µL.
* Lane 15: mock SN again, or a spare amount.

## How many gels

* Three gels on three different days. Each gel has duplicates, so each amount has 6 readings.
* The tool averages control gels (it fits one shared slope and a separate scale per gel), and pools the scatter, so each gel makes the saturation test sharper.
* Do not delete a gel because it looks different. Add it, and look at the "Range study" panel to see why.

## Checks the new curve must pass (read in the tool)

1. Every amount seen in both lanes, and the mock lane clearly below the lowest amount.
2. The range study runs in automatic mode (it needs at least 4 duplicate pairs).
3. At least 4 amounts in the linear zone, a span of 4 fold or more.
4. The top of the linear zone reads between 85% and 115% of what was loaded.
5. Lane scatter at or below about 20%.
6. The slope b agrees between gels within about 0.15.
7. If the linear zone is narrower than 4 fold, repeat with steps of 1.4 fold across the same span before accepting it.

## After the curve exists: how samples use it

1. Scouting gel: each sample at three dilutions, for example 1:5, 1:10 and 1:20, to see where the band lands. If a sample is about 2000 ng per lane undiluted, those give about 400, 200 and 100 ng. (That number is an example from your session and rests on an uncertain gel scale.)
2. Real gels: each sample at two dilutions 2 fold apart, both inside the linear window, typed with the same name and the dilution filled in. The tool then runs its linearity check: if the stronger lane reads lower than the weaker one after multiplying back, it is saturated.
3. Three controls per sample gel that bracket the samples, for example about 120, 200 and 380 ng, instead of two. Samples should land between the lowest and highest control.
4. Always a mock lane, typed as mock.
5. Dilution typed in every sample lane. Type 1 when a lane is not diluted.

## When to rebuild the curve

* A new gel batch, a new stain lot, a new imager or exposure routine, or a different IgG.
* When the scale (A) of a control gel moves by more than about 2 fold from the library.
* Otherwise, check once a year with a full series.
