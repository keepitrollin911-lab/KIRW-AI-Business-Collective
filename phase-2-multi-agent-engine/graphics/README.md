# Quantum V3.2 asset pipeline

This preview is opt-in at /matrix-quantum-v3/. The production dashboard and original automation/approval controls remain separate. No external model service or paid API is used.

## Offline export
Run Blender locally with a clean factory scene:
```
blender --background --factory-startup --python-exit-code 1 --python phase-2-multi-agent-engine/graphics/blender/generate_processor.py -- "$PWD/phase-2-multi-agent-engine/public/matrix-quantum-v3/models/master-processor.glb"
```
The same source exports a GLB for Blender/editor reuse and a compact JSON mesh for the browser. The browser loader permits only a fixed same-origin asset and validates material names, geometry, coordinate and size limits. The procedural base is always available; generated files must be reviewed and included before a production release. CI generates both assets in its isolated test checkout and retains them for one day. Do not install Blender on Render.

## Verification
Graphics CI checks the dependency audit, browser loading of generated assets, fallback when missing, locked controls, no external writes and desktop/mobile-sized viewports. Real device performance and release approval remain separate.
