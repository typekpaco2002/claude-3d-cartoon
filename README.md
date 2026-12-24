# claude-3d-cartoon

A free Claude Code skill that makes vertical 3D cartoon shorts entirely in code: flat ink characters with thick outlines in a real, lit three.js world. No video generator, no 3D program, no image files.

It comes from this video, where Claude Opus 5.6 makes a 50 second short about a cow with eyes on her butt: https://youtu.be/xvUQ7FLXpeg (Max Teach AI on YouTube).

## What's inside
- `style.md`: 39 rules for story, picture, camera and acting. The numbers were measured on ten shorts of this style with 10 to 37 million views each (December 2026).
- `prompts/`: the three prompts from the video, word for word.
- `scripts/`: `anim.py` renders any second or the whole film, `timing.py` writes down the time of every word, `measure.py` puts your short next to the ten.
- `example/`: the complete cow film as code, with its story, sources and timing. The voice recording is not included.

## Install
```
git clone https://github.com/typekpaco2002/claude-3d-cartoon ~/.claude/skills/3d-cartoon-short
```
Then, in Claude Code, in an empty folder: `/3d-cartoon-short` and your idea. It stops after the story, after the first version and after the measurements, and asks what you think.

You need Python 3.10+. The first run downloads a browser for rendering, ffmpeg and three.js.

## Your own story
The rules describe how the style works. Make your own characters, stories, sets and lines, and never copy another channel's.

Code: MIT. Not affiliated with Anthropic.
