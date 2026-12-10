# Quantum V4.0 asset pipeline

This preview is opt-in at /matrix-quantum-v3/. The production dashboard and original automation/approval controls remain separate. No external model service or paid API is used.

## Offline export
Run Blender locally with a clean factory scene:
```
blender --background --factory-startup --python-exit-code 1 --python phase-2-multi-agent-engine/graphics/blender/generate_processor.py -- "$PWD/phase-2-multi-agent-engine/public/matrix-quantum-v3/models/master-processor.glb"
```
The same source exports a GLB for Blender/editor reuse and a compact JSON mesh for the browser. The browser loader permits only a fixed same-origin asset and validates material names, geometry, coordinate and size limits. The procedural base is always available. The checked-in browser asset was exported by Blender in workflow run 48445932206 (11,566 bytes, 5 mesh templates, 35 instances, SHA-256 e273194ee87ead328e597c40a7cdd8c1942f85be3bb9f43f16df66a1dcdcdfe7). CI verifies the committed asset's checksum, regenerates the GLB and JSON into a separate temporary folder, validates the new mesh, and exercises the committed asset in a browser. The review artifact includes regenerated models and fixture-only preview screenshots for one day. Do not install Blender on Render.

## Verification
Graphics CI checks the dependency audit, browser loading of generated assets, fallback when missing, locked controls, no external writes and desktop/mobile-sized viewports. Real device performance and release approval remain separate.

## V4.0 release candidate
V3.3 adds locally generated studio reflections and selectable lighting; V3.4 mirrors real existing command status and renders retained cohort values as columns or a trend; V3.5 provides battery rendering mode, frame throttling, discrete touch zoom and on-demand rendering when motion is disabled; V3.6 adds three validated local visual profile slots and full-screen with expanded fallback. V4.0 combines these with the existing full dashboard, business controls, panel arrangement, approval gates and standard non-WebGL fallback. No provider, account, business data, or execution flags are saved in visual profiles. Lighting and reflections are decorative, not agent traffic. Actual phone performance, visual acceptance and release authorization are not established by automated browser tests.
