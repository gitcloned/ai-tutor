# Optics: using the first three diagrams in lessons

These diagrams work in Studio and through the canvas `model:` command. Students can enter predictions by number or by tapping the diagram. They support controlled reveal and persist in the notebook. They do not yet grade freehand ray constructions.

Declare the model IDs in the lesson preamble so the tutor receives their manifests:

```text
# Models: plane-reflection, spherical-mirror, plane-refraction
```

## Plane mirror: angles and rotation

For Plane Mirror Learn steps 2–3 and 5, and angle/rotation questions:

```text
model: plane-reflection
/mode: ask
/incidence: 50
/angle-label: surface
/rotation: 0
/normal: show
```

This displays the given 40° surface angle and asks for the reflection angle. `incidence` always measures from the original normal. With `/rotation: 10`, the task asks for the signed reflected-ray turn (clockwise positive), keeping the incident ray fixed.

## Spherical mirrors: image location

Matches the Learn worked example and Master question 1:

```text
model: spherical-mirror
/mode: ask
/mirror: concave
/focal-length: 10
/object-distance: 15
/object-height: 4
```

Input distances are positive magnitudes. The student's answer is Cartesian signed v: −30 cm here. Convex mirrors use positive f; concave mirrors use negative f. This is an ideal paraxial model. At the focus, select “Image at infinity.”

## Plane refraction: Snell's law

Matches Refraction Learn step 4:

```text
model: plane-refraction
/mode: ask
/n1: 1
/n2: 1.5
/incidence: 30
/normal: show
```

The child predicts r from the normal. For glass-to-air, swap the indices. Above the critical angle, select “Total internal reflection.”

## Reveal only the next step

```text
model: spherical-mirror
/action: reveal-next
```

Repeated calls reveal the parallel ray, then the pole ray, then the image and measurements. Reflection/refraction reveal the outgoing ray first, then its numerical result.

- `/action: reveal`: show the solution.
- `/action: reset`: clear attempts and reveal progress in ask mode.
- `/action: remove`: unpin on the canvas, preserving notebook history.
- `/mode: explore`: sliders with the solution visible.
- `/mode: show`: a fixed demonstration.

Changing scene parameters clears attempts. Canvas reveal calls preserve the scene and prior steps. Studio Run syntax starts fresh; use its action buttons for sequential reveals.

## Student events

`optics-attempt` includes model, activity ID, answer, scene configuration, client-reported correctness and `assisted`. Any revealed step marks subsequent submissions assisted. The tutor should verify the prediction against the scene and distinguish it from independent assessment evidence.

## Remaining scenes

Plane-mirror object/image motion, minimum mirror height, multiple mirrors, apparent depth, slabs, lenses and instruments are not implemented yet. Existing Garage plans and question resources have not been modified.
