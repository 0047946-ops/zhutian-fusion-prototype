# Paper Shaders (vendored subset, pinned)

- Package: `@paper-design/shaders@0.0.84` (pinned; upstream ships breaking changes under 0.0.x)
- Source: https://github.com/paper-design/shaders
- License: Apache-2.0 (see LICENSE and NOTICE in this folder; license changed to Apache-2.0 in 0.0.77, earlier PolyForm Shield versions are not used)
- Vendored subset only: ShaderMount + mesh-gradient fragment shader for the title/login background.
- Fallback: if WebGL2/module loading fails, the game keeps the original CSS abyss title background.
