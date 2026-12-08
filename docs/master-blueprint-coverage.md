# Cutlane master blueprint coverage

Scope is the 407 numbered requirements in *Pro Video Editor — Master Feature Blueprint*, reviewed against Cutlane 0.18.0 source and the local checks for this update. Preset catalog entry counts are independent of the blueprint count.

| Implemented | Partial | Open | Unverified | Total |
| ---: | ---: | ---: | ---: | ---: |
| 170 | 77 | 160 | 0 | 407 |

Implemented rows have a working editor path identified. Partial rows have an editor path with a remaining requirement or a material platform verification gap. Open rows have no matching workflow identified. Unverified rows need a closer review of the source or preset coverage.

## Foundation

| ID | Requirement | Status | Evidence or remaining behavior |
| --- | --- | --- | --- |
| F001 | Unlimited undo and redo | Implemented | Saved project and recovery files keep edit history. |
| F002 | New-project presets | Implemented | Aspect ratio presets and match first clip. |
| F003 | Auto-save and crash recovery | Implemented | Background draft with restore on startup. |
| F004 | Version backups | Implemented | Named, timestamped snapshots. Open as copy or restore. |
| F005 | Save, Save As and Duplicate | Implemented | Save, Save As and Save a project copy. |
| F006 | Recent-projects launcher | Implemented | Thumbnails, last opened and pinned projects. |
| F007 | Missing-media detection and relink | Implemented | Detect offline files and relink individually or by a unique filename and byte-size match in a folder. |
| F008 | Collect project | Implemented | Collect project with media rewrites paths into a portable folder. |
| F009 | Non-destructive editing | Implemented | Timeline edits reference the original files. |
| F010 | Drag-and-drop import | Implemented | Desktop file and folder drops support multiple paths. |
| F011 | Wide format support | Partial | FFmpeg probes and renders common types. Preview coverage depends on the WebView codecs and proxies. |
| F012 | Phone-footage fix | Implemented | Synthetic variable-frame-rate footage stays in sync through a source trim and constant-frame-rate export. The test compares the visible flash and decoded audio onset. |
| F013 | Media bin | Implemented | List and thumbnail views with nested project bins. |
| F014 | Hover-scrub | Implemented | Hover and move over a video thumbnail to scrub its source or proxy. |
| F015 | Search and filter | Implemented | Name, type, duration, added date and resolution filters. |
| F016 | Metadata panel | Implemented | Desktop probing supplies codec, dimensions, frame rate, duration, audio channels and bytes. |
| F017 | Ratings, labels and favorites | Implemented | Ratings, labels and a favorites filter. |
| F018 | Image and GIF import | Implemented | Still images use the configurable default duration. Transparent PNG and WebP import as stills. Animated GIFs get a timed preview proxy and export from the original. |
| F019 | Audio import with waveform | Implemented | Audio waveform thumbnails. |
| F020 | Safe card and phone import | Partial | Copy mounted folders with SHA-256 verification and content deduplication. Direct import from MTP devices remains open. |
| F021 | Built-in recorder | Partial | Microphone, webcam and screen capture can save to the bin or timeline. Simulated capture and native reimport passed. Test webcam hardware and the Windows screen-sharing picker on a physical Windows device. |
| F022 | Transport controls | Implemented | Space toggles playback. J/K/L rewinds, pauses and plays at up to 8×. |
| F023 | Frame stepping | Implemented | Frame, one-second, five-second and cut navigation. |
| F024 | Timecode display | Implemented | Editable timecode in the program viewer. |
| F025 | Loop playback | Implemented | Loop the marked range or the selected clips when there is no marked range. |
| F026 | Source and program viewers | Implemented | Source and program viewers can open side by side. |
| F027 | Viewer zoom | Implemented | Fit, fill, scrollable 100% and 200% zoom, and fullscreen. |
| F028 | Guides | Implemented | Grid and title-safe overlays, plus distinct composition guides for Shorts, Reels and TikTok. |
| F029 | Playback quality selector | Implemented | Full, Half and Quarter resolution with a live dropped-video-frame counter, docked beside the program timecode. |
| F030 | Audio meters and scrub | Implemented | Left and right dBFS peak meters read the Web Audio program bus. Scrubbing still plays audio. An estimate is labeled when the meter falls back to source analysis. |
| F031 | Transparency view | Implemented | Checkerboard and custom preview backgrounds. |
| F032 | Multi-track timeline | Implemented | No fixed track count. |
| F033 | Insert and overwrite | Implemented | Use comma or period in the Source viewer to insert or overwrite its range on the target track. |
| F034 | Split at playhead | Implemented | Split selection or all unlocked tracks at the playhead. |
| F035 | Trim by dragging | Implemented | Drag either clip edge with timing feedback. |
| F036 | Delete and ripple delete | Implemented | Delete or ripple delete. |
| F037 | Magnetic snapping | Implemented | Timeline snap and a temporary drag bypass. |
| F038 | Keyboard nudge | Implemented | Move or trim either edge by one or ten frames. |
| F039 | Multi-select | Implemented | Shift/Ctrl-click, Alt-drag marquee on empty timeline space and select forward from the playhead. |
| F040 | Copy, cut, paste, duplicate | Implemented | Cut, copy, paste and duplicate clips. Clipboard transfers referenced assets between open projects. |
| F041 | Link and group | Implemented | Link and unlink selected clips. Detached and patched audio starts linked to picture. Linked clips move, nudge, split and delete together. |
| F042 | Track controls | Implemented | Lock, mute, hide and solo individual tracks. |
| F043 | Timeline zoom | Implemented | Timeline zoom, fit and individually adjustable track heights. |
| F044 | Markers and ranges | Implemented | Colored markers and In / Out range. |
| F045 | Cross-dissolve by drag | Implemented | Adjacent clips accept drag-and-drop transitions with editable duration. |
| F046 | Constant speed and reverse | Partial | 0.10× to 10× constant-speed playback and export. General reverse remains open. |
| F047 | Freeze frame | Implemented | Read the selected source frame into a still and insert an adjustable hold into the clip's track. |
| F048 | Basic transform | Implemented | Clip x/y, scale, rotation, flip and canvas positioning. |
| F049 | Crop and fit | Implemented | Crop, fit, fill or stretch in program preview and export. |
| F050 | Opacity | Implemented | Opacity and fades. |
| F051 | Basic titles | Implemented | Title inspector exposes font family, size, color, left/center/right alignment and a colored background box. Native title export covers these settings. |
| F052 | Basic audio | Implemented | Per-clip gain, draggable audio fade handles and mute. |
| F053 | Detach audio | Implemented | Detach picture audio to an editable track or extract the isolated source range to WAV. |
| F054 | Voice-over recording | Implemented | Microphone recording with countdown and automatic insertion at the playhead. |
| F055 | Basic color correction | Implemented | Clip brightness, contrast, saturation, temperature and tint controls render in preview and export. The native test verifies tinted pixels. |
| F056 | One-click export presets | Implemented | YouTube HD/4K, vertical and square delivery sizes in the Export resolution menu. |
| F057 | Format and codec choice | Partial | MP4 H.264/H.265, WebM VP9, GIF, MP3 and WAV passed FFmpeg tests. HEVC availability on Windows depends on encoder support. |
| F058 | Resolution, frame rate and quality | Implemented | Preset and custom dimensions, output frame rate, quality levels and optional video bitrate. |
| F059 | Export range | Implemented | Whole timeline, marked range or selected clips. |
| F060 | Hardware encoding with fallback | Partial | Hardware encoders are tried before software. Windows GPU execution still needs verification. |
| F061 | Background export | Implemented | Background export shows progress and estimated time remaining, supports cancellation and keeps the timeline editable. |
| F062 | Still-frame export | Implemented | PNG and JPEG at the playhead through Export. |
| F063 | Size estimate and finish actions | Partial | Size estimates for audio and explicitly set video bitrates. Open the output file or folder from Jobs. Sharing remains open. |
| F064 | Core shortcuts | Partial | Editable keyboard map. Shortcut hints are shown on some controls. |
| F065 | Context menus | Implemented | Right-click actions for clips, track headers, timeline markers and media-bin entries. |
| F066 | Dark theme with scalable UI | Implemented | Persistent interface scale control and high-contrast colors. |
| F067 | Dockable panels | Open |  |
| F068 | Preferences | Partial | Persistent still and title durations, autosave delay and proxy preferences. Cache relocation and language selection remain open. |
| F069 | First-run tutorial | Implemented | Editable sample project with guided seek, split and undo actions and shortcut hints. |
| F070 | Localization | Open |  |
| F071 | Status bar | Implemented | Status bar shows save state, measured local cache size and progress for the active background task. |
| F072 | Accessibility basics | Partial | Persistent high-contrast mode and interface scaling, with keyboard access to core workflows. Complete keyboard coverage still needs verification. |

## Speed Layer

| ID | Requirement | Status | Evidence or remaining behavior |
| --- | --- | --- | --- |
| F073 | Command palette | Partial | Search commands, presets, clips and markers. Additional tools remain to be surfaced. |
| F074 | Quick-cut while playing | Implemented | Split uses the live playback clock and snaps to the timeline frame. The keyboard workflow was tested during playback. |
| F075 | Smart ripple | Implemented | Ripple deletion and drag trims respect track-level opt-outs and leave other tracks untouched. |
| F076 | Batch apply | Partial | Selected clips accept batch attribute paste. General batch application remains open. |
| F077 | Paste attributes | Implemented | Copy and paste selected attribute categories. |
| F078 | Favorites bar | Implemented | Pin ten presets across the catalog and apply them with the 1–0 keys. |
| F079 | Recent and most-used lists | Implemented | Recently used and most-used sorting covers fonts as well as effect, transition and preset libraries. |
| F080 | Smart selection | Implemented | Select clips by source, effect, title or duration. Highlight all empty timeline ranges and close eligible gaps together while preserving locked clips. |
| F081 | Source-range drag | Implemented | Mark In and Out in the Source viewer, then drag the range to a track. Comma and period insert or overwrite that range at the timeline playhead. |
| F082 | Drag-to-replace | Implemented | Alt-drag to replace a clip’s source while preserving its edits. |
| F083 | Adjustment layers | Implemented | Adjustment layers affect composite image beneath them. |
| F084 | Compound clips | Implemented | Editable compounds. |
| F085 | Timeline search | Implemented | Search clips, effects, marker names and comments, captions and saved source transcripts. Jump to the matching timeline position. |
| F086 | Tidy timeline | Partial | Remove unused tracks and close gaps across tracks while preserving audio-picture timing, markers and locked tracks. Automatic alignment remains open. |
| F087 | One-click animation presets | Partial | Downloadable motion recipes. Coverage varies by clip and preset type. |
| F088 | Strength and Speed sliders | Partial | Some preset controls. Shared strength, speed and keyframe editing on every preset remain open. |
| F089 | Text animation presets | Implemented | Text-animation presets with character, word and line variants. |
| F090 | Hover preview | Partial | Preset cards and look previews. Check live hover on the selected clip for each catalog. |
| F091 | Speed-ramp presets | Partial | Preset video motion and a speed-ramp cut. Reusable speed curves and beat alignment remain open. |
| F092 | Punch-in zoom presets | Implemented | Subtle push-in, 1.3× snap zoom and slow zoom with automatic easing. The snap zoom has an editable shortcut. |
| F093 | Camera-shake and handheld presets | Implemented | Light, medium and heavy shake hits and handheld motion, with motion blur that follows the movement. |
| F094 | Hit effects | Implemented | Shake, flash and glitch hit presets snap to nearby markers or detected beats when timeline snapping is enabled. |
| F095 | Motion-path presets | Implemented | Swoop, orbit, drift and parallax commands apply to visual clips. Automatic Ken Burns uses alternating directions for selected stills. |
| F096 | Reveal and wipe presets | Implemented | Circle, diagonal, brush and ink transitions render with both shots visible during the reveal. |
| F097 | Animated backgrounds | Implemented | Insert looping gradients, film grain, bokeh and particle backgrounds with editable loop duration and color. |
| F098 | Save as preset | Implemented | Capture a clip’s animations, keyframes, look and effect stack in My clip presets. Reattach media maps in the target project. |
| F099 | Transition packs | Partial | Transition packs and previews. Check live hover behavior across each pack. |
| F100 | One-key transition | Implemented | T applies the current favorite transition or cross dissolve. Ctrl+T cycles through downloaded favorites. |
| F101 | Transition to all cuts | Partial | Apply one downloaded visual transition or a mix of favorites across selected cuts. Legacy overlaps and editorial cut operations remain manual. |
| F102 | Effect preset packs | Implemented | Downloadable effect packs and timeline effect stacks. |
| F103 | Look library | Partial | Look library. Full LUT import and adjustable intensity across look types remain open. |
| F104 | Cinematic bars | Implemented | Timeline overlay clips for animated 2.39:1 and 1.85:1 bars. Opening and closing are adjustable and tested in exported frames. |
| F105 | Blurred-background fill | Implemented | Fit with blurred background fills unused canvas space in editor preview and native export. |
| F106 | Frame and device presets | Partial | Frame and matte presets. Device mockup coverage remains open. |
| F107 | Split-screen and layout templates | Open |  |
| F108 | Recipes | Partial | A saved clip style combines a look, effect stack and motion presets. Cross-track recipes with independent sound effects remain open. |
| F109 | Macro sliders | Implemented | Expose selected opacity, contrast, saturation and motion-strength sliders when saving a visual preset. |
| F110 | Preset library | Implemented | Catalog categories, shared favorites, optional catalog tags, editable personal tags and search. My clip presets supports the same organization. |
| F111 | Preset import and export | Implemented | Download and import versioned clip preset files without exporting the original footage. |
| F112 | Before-and-after toggle | Partial | Color bypass and before/after in the Photo workspace. Preset-wide compare remains open. |
| F113 | Caption style presets | Implemented | Caption style preset recipes. |
| F114 | Lower-third templates | Implemented | Lower-third title presets. |
| F115 | Title templates | Implemented | Editable title preset layouts. |
| F116 | Intro, outro and logo-reveal templates | Partial | Motion titles and reveals. Verify full editable intro, outro and logo templates. |
| F117 | End-screen and call-to-action templates | Implemented | Editable subscribe, follow, like and link-in-bio end screens with animated entrances and exits. |
| F118 | Sticker, emoji and GIF libraries | Open |  |
| F119 | Callout and annotation pack | Partial | Editable title presets and procedural callout graphics. Dedicated annotation template workflow remains open. |
| F120 | Brand kit | Open |  |
| F121 | Project templates | Implemented | New Project opens editable Podcast clip, 15-second ad, Vlog and Tutorial timelines with named tracks and footage slots. |
| F122 | Template slots | Implemented | Drop footage into a template slot and keep its placement, length, keyframes and surrounding captions. |
| F123 | Batch variants | Implemented | The CLI batch manifest fills named footage slots and replaces named titles and captions per output using the same saved template. |
| F124 | Auto-fit text | Open |  |
| F125 | Safe-zone-aware placement | Implemented | Project templates can place titles and captions inside the same TikTok, Reels or Shorts safe areas shown in the viewer. |
| F126 | Smart aspect refit | Implemented | Refit the whole project to 16:9, 9:16 or 1:1. Nested titles resize and stay in the new safe area. Cropped template slots can switch to blurred fill. |
| F127 | One-click voice fix | Implemented | Fix Voice combines spectral denoise, EQ, compression and de-essing with adjustable strength in the Audio inspector. |
| F128 | Loudness target | Implemented | Choose −14, −16 or −23 LUFS in Export. The native renderer normalizes the selected delivery range. |
| F129 | Auto-duck | Implemented | Dialogue drives music ducking with adjustable depth and recovery time. Export uses the processed dialogue bus as the sidechain. |
| F130 | Sound-effects library | Implemented | Preview and search original offline whooshes, hits, risers and UI sounds by mood or type. Drag them onto the timeline or a cut or add at the playhead. |
| F131 | Music library with fit-to-length | Implemented | Filter original background music by mood and genre. Fit a backing track to a timeline up to 30 minutes with a resolved ending. |
| F132 | Beat markers | Implemented | Estimate tempo from source onsets, adjust tempo, meter and phase, and place editable beat and bar markers. Clip edges and transform keys snap to these markers. |
| F133 | SFX on transitions | Implemented | New slide and whip cuts add a synchronized whoosh by default in preview and export. Toggle it in Transition settings. Effects stems include the sound. |
| F134 | Audio presets | Implemented | Podcast, Radio, Telephone, Cinema, Hall and Fix Phone Mic presets for clips and mixer strips. |
| F135 | Click-free edits | Implemented | Smooth Audio Cuts applies 5 ms crossfades when adjacent clips have source handles and short anti-click fades otherwise. |
| F136 | Multi-ratio export | Implemented | 16:9, 9:16 and 1:1 from one batch. |
| F137 | Platform presets with warnings | Partial | Common aspect and project presets. Platform warning rules remain open. |
| F138 | Export queue | Implemented | Reserve destinations and queue, reorder or remove single exports during the current editor session. |
| F139 | Target file size | Implemented | Calculate the bitrate from the file-size limit and duration, retry oversized output and verify the final file size before saving. |
| F140 | Direct publish | Open |  |
| F141 | Thumbnail maker | Partial | Still-frame output and photo editing. Dedicated thumbnail templates remain open. |
| F142 | Loop exports | Implemented | Looping GIF, WebP and APNG. Render short MP4 loops from In / Out. |
| F143 | Chapter list from markers | Implemented | Copy a chapter list from timeline markers. |
| F144 | Custom export presets | Implemented | Save, import and download named JSON profiles for codec, dimensions, frame rate, quality and bitrate. |
| F145 | Draft export | Implemented | The quick draft command exports a quarter-resolution H.264 review copy at fast quality. |

## Pro Craft

| ID | Requirement | Status | Evidence or remaining behavior |
| --- | --- | --- | --- |
| F146 | Ripple, roll, slip and slide | Implemented | Numeric ripple start/end, roll, slip and slide with source-handle and lock validation. |
| F147 | Dual-viewer trim mode | Open |  |
| F148 | Multi-point trimming | Implemented | Apply numeric edits to multiple independent trim points, including audio-track cuts. |
| F149 | J-cuts and L-cuts | Implemented | Configurable J-cut and L-cut shortcuts extend audio before or after a straight picture cut. Duration is editable and limited by available source audio. |
| F150 | Track targeting and source patching | Implemented | Source viewer targets unlocked picture and audio tracks for insert and overwrite, with original, left or right source audio. |
| F151 | Four-point edit | Implemented | Source and timeline In/Out points support fit-to-fill and ripple replacement on the target track. |
| F152 | Match frame and reveal source | Implemented | Match the selected timeline frame in the Source viewer. |
| F153 | Multiple sequences | Implemented | Independent sequences share a media library. |
| F154 | Nested sequences with live links | Partial | Compounds have nested content. Live-linked sequence instances remain open. |
| F155 | Sequence index | Implemented | Search clips, effects, transitions, markers and captions in the main timeline, named sequences and compounds. Jump to the matching sequence and frame. |
| F156 | Timeline snapshots and compare | Implemented | Compare the active timeline with a saved snapshot. |
| F157 | Subclips and range markers | Implemented | Save, reopen and remove named source ranges in the Source viewer. |
| F158 | Retime curves | Open |  |
| F159 | Time remap with pitch-preserving audio | Implemented | Native export preserves pitch across constant rates from 0.10× to 10×. Variable retiming is tracked under F158. |
| F160 | Sync locks and mixed frame rates | Implemented | Per-track sync locks follow ripple edits. Mixed-rate sources conform to the timeline frame rate. |
| F161 | Keyframe editor with graph view | Partial | Graph editor shows position, scale, rotation and opacity. Edited Bézier handles are preserved through trims and export. Mask and audio automation remain in their existing editors. |
| F162 | Easing library and loop modes | Partial | Clip interpolation settings and preset curves. General loop and curve library remain open. |
| F163 | On-canvas motion paths | Partial | On-canvas positioning and tracked point paths. Dedicated curve handles remain open. |
| F164 | Anchor and pivot control | Open |  |
| F165 | Keyframe copy, paste and offset | Implemented | Copy transform keys, paste across selected clips, offset by frame count and scale timing. |
| F166 | Auto-smooth and simplify | Implemented | Smooth interior transform points and simplify redundant keys per channel, with adjustable strength, tolerance and a before-and-after count. |
| F167 | 3D transform lite | Partial | Preset perspective and simulated tilt effects. General per-layer 3D transform controls remain open. |
| F168 | Parent and child linking | Open |  |
| F169 | Simple expressions | Open |  |
| F170 | Motion blur | Partial | Motion Blur effect and transition presets. Shutter-angle controls for keyframed motion remain open. |
| F171 | Stabilizer | Open |  |
| F172 | Primary wheels | Implemented | Lift, gamma and gain wheels and values. |
| F173 | Curves | Implemented | Linked and individual channel curves. |
| F174 | Scopes | Implemented | Waveform, parade, histogram and vectorscope on source media. |
| F175 | LUT support | Partial | A LUT effect can load a cube file. General grade-stack LUT management remains open. |
| F176 | Camera log detection | Open |  |
| F177 | Color-managed pipeline | Open |  |
| F178 | HDR support | Open |  |
| F179 | Secondary grading | Open |  |
| F180 | Shot match | Open |  |
| F181 | Layered grading | Partial | Clip and compound grades. Whole-timeline grading stack remains open. |
| F182 | Grade gallery | Open |  |
| F183 | Film-look tools | Implemented | The Color workspace groups grain, halation, bloom, vignette, gate weave and lens flare as independently toggled effects. |
| F184 | Compare view | Partial | Grade bypass and version timeline comparison. Dedicated graded frame comparison remains open. |
| F185 | Shape masks | Implemented | Primitive shapes, custom polygon, feather, inversion and keyframes. |
| F186 | Mask and point tracking | Partial | Guided point tracking for reframes and transitions. Dedicated planar mask tracking remains open. |
| F187 | Chroma key | Implemented | Chroma key, tolerance and edge softness. |
| F188 | Luma and difference keys | Open |  |
| F189 | Blend modes | Partial | Some effects use compositing modes. General blend-mode control on arbitrary clips remains open. |
| F190 | Track mattes | Partial | Transition matte inputs and masks. General inter-track matte routing remains open. |
| F191 | Alpha workflow | Implemented | Import alpha PNG, ProRes 4444 and VP8/VP9 WebM, create a transparent preview proxy and export the original alpha. Pixel tests verify round trips. |
| F192 | Corner pin and perspective track | Open |  |
| F193 | Attach to tracker | Partial | Guided tracking can drive reframe and reticle effects. Attaching arbitrary clips to a tracker remains open. |
| F194 | Mask presets | Implemented | Spotlight, vignette, rounded rectangle, letterbox and animated reveal-bar masks from the Mask panel. |
| F195 | Multitrack mixer | Implemented | Track faders, pan, mute and solo feed role buses with independent processing, a master strip and a safety limiter. |
| F196 | Dynamics and EQ | Implemented | Parametric EQ, compressor, limiter, gate and de-esser are available per clip and track and run in the native mix. |
| F197 | Audio restoration | Partial | Spectral denoise, 50/60 Hz hum reduction and click removal. Dedicated de-reverb remains open. |
| F198 | Automation lanes | Implemented | Draw editable clip volume and pan envelopes on the timeline. Trimming and splitting preserve curve timing. |
| F199 | Loudness metering | Implemented | EBU meter shows integrated loudness, true peak and timeline samples for momentary and short-term LUFS. |
| F200 | Audio roles | Implemented | Clip and track roles route to the existing mixer buses. Recognizable source names and recorded or library assets get tag suggestions, with processing matched to the selected role. |
| F201 | Sample-accurate edits | Partial | Native audio delay uses sample precision and fades are processed in the audio stream. Subframe edit handles remain open. |
| F202 | Waveform sync | Implemented | Align an unlocked clip with an external audio recording by correlating overlapping source audio. Preview offset and match strength, then apply one undoable edit. |
| F203 | Spectrogram view | Open |  |
| F204 | Channel mapping | Partial | Automatic stereo downmix, mono-to-both-ears and explicit left/right routing. Full 5.1 delivery routing remains open. |
| F205 | Voice-over palette | Implemented | Monitor the input, punch in on a marked audio range, and preview, rename or reuse saved takes. |
| F206 | Sidechain compression | Implemented | Sidechain dialogue against the music bus and draw a volume envelope for manual ducking on a clip. |
| F207 | Multicam sync | Open |  |
| F208 | Live-cut viewer | Open |  |
| F209 | Angle override | Open |  |
| F210 | Flatten multicam | Open |  |
| F211 | Auto-proxy | Implemented | Optional background proxies for large or high-frame-rate source media. Preview uses proxies and export uses originals. |
| F212 | Render cache | Open |  |
| F213 | Optimized-media transcode | Implemented | Transcode a full-resolution all-intra H.264 preview copy. Optimized mode uses that copy for faster seeking. Export reads the source file. |
| F214 | Hardware decode with fallback | Partial | The native preview path includes a Windows hardware path. End-to-end decoder fallback coverage needs verification. |
| F215 | GPU effects pipeline | Open |  |
| F216 | Low-memory mode | Open | No configurable RAM budget or adaptive task throttling identified. |
| F217 | Effect cost meter | Open |  |
| F218 | Background task manager | Partial | Job progress, errors and cancellation. Multi-job scheduling remains open. |
| F219 | Cache manager | Open | No user-facing cache-size, relocation or purge workflow identified. |
| F220 | Performance panel | Open |  |
| F221 | Chunked export with resume | Open |  |
| F222 | Pre-flight checks | Partial | Missing source and range validation. Full delivery preflight remains open. |
| F223 | Timeline interchange | Open |  |
| F224 | Subtitle formats | Implemented | Import and export SRT and WebVTT. |
| F225 | Pro codecs | Implemented | ProRes and DNxHR 10-bit MOV, AV1 and 10-bit HEVC, H.264 and VP9, plus numbered PNG sequences. Encoder availability depends on the FFmpeg build. |
| F226 | Stems and per-track export | Implemented | Export timeline-aligned WAV files by audible track or role, including dialogue, music and effects. |
| F227 | Batch export | Partial | Aspect-ratio batches, a desktop export queue and CLI manifests for timelines and versions. Browser-rendered presets still require desktop export. |
| F228 | QC checks | Open |  |
| F229 | Alpha-video export | Implemented | Deliver tested alpha-channel ProRes 4444 MOV and VP9 WebM, with transparent PNG export also available. |
| F230 | Frame-rate conversion | Partial | Export frame-rate override. Optical flow and pulldown remain open. |
| F231 | Review burn-ins | Implemented | Render timeline timecode, a text watermark and safe-area guides with a review copy. |
| F232 | Embedded metadata and captions | Partial | Embed chapters from timeline markers, author and description. Broadcast closed captions remain open. |
| F233 | Review links | Open |  |
| F234 | Comments as markers | Implemented | Saved timeline markers carry review comments. Resolve or reopen them from the review list. |
| F235 | Named versions and history | Implemented | Named local versions and comparison. |
| F236 | Shared library and project sync | Open |  |
| F237 | Roles and permissions | Open |  |
| F238 | Approval states | Implemented | Set Draft, In review or Approved in Review comments. The status travels with the saved project and version snapshots. |
| F239 | Project locking and merge | Open |  |
| F240 | Activity log | Open |  |
| F241 | Rich text engine | Partial | Styled titles and text presets. Mixed rich formatting in one title remains open. |
| F242 | Complex-script shaping | Partial | Unicode subtitle and title support. Full complex-script and RTL tests remain open. |
| F243 | Font manager | Open |  |
| F244 | Reusable text styles | Implemented | Persist project-level shared text styles and link title or caption clips. Editing a style updates linked titles across sequences and compounds. |
| F245 | Shape layers | Partial | Shape masks and procedural graphics. General editable vector shape layers remain open. |
| F246 | SVG and vector import | Open |  |
| F247 | Lottie and OGraf import | Open |  |
| F248 | Data-driven titles | Implemented | Timed CSV import places editable lower thirds or subtitles on the active timeline. Accepts CSV exported from spreadsheets. |
| F249 | Subtitle track editor | Implemented | Dedicated subtitle track editor with cue search and replace, frame nudging, position and style controls. |
| F250 | Counters, timers and progress generators | Implemented | Timeline clips generate animated counters, countdowns and progress rings. Edit duration and generator parameters in the inspector. |

## AI Assist

| ID | Requirement | Status | Evidence or remaining behavior |
| --- | --- | --- | --- |
| F251 | Silence remover (L) | Implemented | Configurable local pause scan, preview and edit. |
| F252 | Filler and repeat remover (L) | Implemented | Suggest fillers, repeats, broken words and matching phrase restarts. Review, preview and cut marked words. |
| F253 | Text-based editing (L) | Partial | Word cuts and sentence reordering inside a selected shot. Multi-source transcript editing remains open. |
| F254 | Paper edit (L) | Open |  |
| F255 | Retake finder (L/C) | Open |  |
| F256 | Scene and shot detection (L) | Implemented | Detect and preview local source cuts, split at selected boundaries and optionally save reusable shots to a media bin. |
| F257 | Talking-head tightener (L) | Partial | In-shot pause and filler cleanup. Combined automatic talking-head assembly remains open. |
| F258 | Long-to-shorts (C) | Open |  |
| F259 | Auto-assemble to music (L) | Open |  |
| F260 | Script-to-rough-cut (L/C) | Open |  |
| F261 | Chapter generator (L/C) | Implemented | Generate chapter titles and markers from indexed speech or subtitle cues using gaps and changes in vocabulary. Review names and spacing before applying. |
| F262 | Active-speaker multicam (L/G) | Open |  |
| F263 | Batch dead-air trim (L) | Implemented | Scan selected clips or the active timeline for silent heads and tails, preview the trim count and apply one undoable edit. |
| F264 | Auto B-roll (C/L) | Open |  |
| F265 | Recap and trailer builder (C) | Open |  |
| F266 | Podcast-to-video (L) | Open |  |
| F267 | Visual semantic search (G) | Open |  |
| F268 | Speech search (L) | Implemented | Index speech across placed or unplaced local media. Search saved excerpts and jump to a matched word’s source time when word timings are available. |
| F269 | Face and person tagging (L/G) | Open |  |
| F270 | OCR search (L) | Open |  |
| F271 | Auto-tags and smart bins (G) | Open |  |
| F272 | Quality flags (L) | Open | No source quality flagging workflow identified. |
| F273 | Similar-shot finder (G) | Open |  |
| F274 | Auto clip titles (L) | Open |  |
| F275 | Auto-captions (L) | Partial | Local Windows speech recognition and timed words. Languages depend on installed recognizers. |
| F276 | Animated caption styles (L) | Implemented | Animated caption presets. |
| F277 | Caption auto-format (L) | Implemented | Wrap captions at a character limit and extend cue duration within available gaps to meet the configured reading speed. |
| F278 | Custom dictionary and mixed-language speech (L) | Open |  |
| F279 | Keyword emphasis (L/C) | Implemented | Apply automatic keyword colors to selected captions or all unlocked captions. Uses the existing word cues and estimates timing for imported captions. |
| F280 | Translation and bilingual captions (C) | Open |  |
| F281 | Speaker labels (L/G) | Open |  |
| F282 | Auto-dubbing (C) | Open |  |
| F283 | Bleep and mute (L) | Open |  |
| F284 | Subtitle QA (L) | Implemented | Find overlaps, fast reading and long lines. Detect missing coverage from a reference subtitle file. |
| F285 | Background remover (G/L) | Partial | Locally rendered image and video cutout. Higher-detail edge refinement needs verification. |
| F286 | Click-to-mask and track (G) | Open |  |
| F287 | Mask edge controls (G) | Partial | Manual mask feather, opacity and expansion. AI-specific matte edge refinement remains open. |
| F288 | Background replace (G) | Partial | Combine a cutout with a separate underlying track. One-step AI replace remains open. |
| F289 | Auto-reframe (G/L) | Partial | Guided point tracking writes portrait or square framing keys for one clip. Automatic speaker detection remains open. |
| F290 | Auto punch-in (L) | Partial | Punch-in motion presets and guided reframing. Automatic emphasis-triggered edits remain open. |
| F291 | Object and people remover (G/C) | Open |  |
| F292 | Auto-blur (L/G) | Open |  |
| F293 | Face retouch (G) | Open |  |
| F294 | Eye-contact correction (C/G) | Open |  |
| F295 | Relight (G/C) | Open |  |
| F296 | Upscale and restore (G) | Open |  |
| F297 | Frame interpolation (G) | Open |  |
| F298 | Video denoise (G) | Open |  |
| F299 | One-click Auto Color (L) | Open |  |
| F300 | Look from reference (L) | Open |  |
| F301 | Depth effects (G) | Open |  |
| F302 | Sky and background enhance (G) | Open |  |
| F303 | Auto-fix flicker and lens issues (L) | Open |  |
| F304 | Screen-recording polish (L) | Open |  |
| F305 | Black-bar trim (L) | Implemented | Detect consistent letterbox and pillarbox borders and apply reversible source crop in preview and export. |
| F306 | Voice isolation and denoise (L/G) | Open |  |
| F307 | Crosstalk separation (G) | Open |  |
| F308 | Stem separation (G) | Open |  |
| F309 | Auto-mix leveling (L) | Open |  |
| F310 | Text-to-speech voice-over (L/C) | Open |  |
| F311 | Voice cloning with consent check (C) | Open |  |
| F312 | Music generation (C) | Open |  |
| F313 | SFX generation synced to picture (C) | Open |  |
| F314 | Soundscape from picture (C) | Open |  |
| F315 | Room-tone fill (L) | Open |  |
| F316 | Beat and section detection (L) | Partial | Beat data is detected from media audio. Music sections remain open. |
| F317 | Word-level audio repair (C) | Open |  |
| F318 | Prompt assistant (C/L) | Open |  |
| F319 | Edit log with per-step revert (L) | Partial | Speech edits and guided reframes log changes. Independent revert for arbitrary steps remains open. |
| F320 | Interactive edit in the viewer (C) | Open |  |
| F321 | Text-to-video and image-to-video clips (C) | Open |  |
| F322 | Generative extend (C) | Open |  |
| F323 | Script-to-video (C) | Open |  |
| F324 | AI presenter clips (C) | Open |  |
| F325 | Prompt-to-preset (C/L) | Open |  |
| F326 | Title, hook and hashtag writer (C) | Open |  |
| F327 | Thumbnail generation (C) | Open |  |
| F328 | Storyboard and shot-list generator (C) | Open |  |
| F329 | Video style transfer (C/G) | Open |  |
| F330 | AI feedback (C/L) | Open |  |
| F331 | Hook and virality score (C) | Open |  |
| F332 | Smart template fill (C/L) | Open |  |
| F333 | Natural-language find and change (L) | Open |  |

## Platform and Frontier

| ID | Requirement | Status | Evidence or remaining behavior |
| --- | --- | --- | --- |
| F334 | Plugin SDK | Partial | An extension registry supports optional analysis actions. Broad stable plugin SDK remains open. |
| F335 | Sandboxed runtime | Partial | Some analysis can run in workers. General installable-plugin sandbox remains open. |
| F336 | Permission manifest | Partial | Some extension metadata and permission declarations. Full permission enforcement remains open. |
| F337 | OpenFX host | Open |  |
| F338 | Audio plugin hosting | Open |  |
| F339 | Shader effects | Partial | Built-in programmable effects and filter graph recipes. A user-facing shader plugin host remains open. |
| F340 | Auto-generated parameter UI | Partial | Built-in preset and extension controls. Automatic plugin parameter UI remains open. |
| F341 | Plugin manager | Partial | Extension catalog and enable controls. General installer and updater remain open. |
| F342 | Crash isolation and health | Partial | Dedicated worker process for cutout. Plugin crash recovery and health reporting remain open. |
| F343 | Plugin dev kit | Open |  |
| F344 | Signing and verification | Open | No general plugin package signing and verification feature identified. |
| F345 | Bring-your-own-model | Partial | Optional local cutout model download. Arbitrary model registration remains open. |
| F346 | Open preset and pack format | Partial | Versioned preset-pack JSON and assets. Full portable packaging and dependency workflow remains open. |
| F347 | Paid-plugin licensing | Open |  |
| F348 | Panel and theme plugins | Open |  |
| F349 | Code clips | Open |  |
| F350 | Props to Inspector | Open |  |
| F351 | Live code panel | Open |  |
| F352 | Prompt-to-code clip | Open |  |
| F353 | Component library | Open |  |
| F354 | Data-to-video | Open |  |
| F355 | Chart and data-viz kit | Open |  |
| F356 | Deterministic rendering | Open | The programmable code-clip rendering contract remains open. |
| F357 | Audio-reactive visuals | Partial | Audio-reactive presets. General code access to spectrum data remains open. |
| F358 | 3D scenes | Open |  |
| F359 | Web graphics as sources | Open |  |
| F360 | Timeline-to-code round trip | Open |  |
| F361 | Headless render | Partial | The console renderer runs local projects without the editor UI. Browser-rendered media and server mode remain open. |
| F362 | Embeddable player | Open |  |
| F363 | Code-clip sandbox | Open |  |
| F364 | Template packaging | Open |  |
| F365 | Scripting API | Open |  |
| F366 | MCP server | Open |  |
| F367 | Agent safety | Open |  |
| F368 | Macro recorder | Open |  |
| F369 | Watch-folder automations | Open |  |
| F370 | Headless CLI batch | Implemented | Render an ordered JSON list of saved projects, timelines or versions from the CLI. |
| F371 | Open project schema | Implemented | Project-format documentation, version validation, native schema sources and an indented JSON writer. |
| F372 | Event hooks | Open |  |
| F373 | Extensible command palette | Partial | Command palette reaches presets and editor actions. Third-party command registration remains open. |
| F374 | Local control API | Open |  |
| F375 | Batch operations | Partial | Local batch operations for selected edits and aspect variants. General programmable batch API remains open. |
| F376 | Shareable workflow recipes | Open |  |
| F377 | Scheduled jobs | Open |  |
| F378 | Webhooks | Open |  |
| F379 | Marketplace | Open |  |
| F380 | Shareable skills | Open |  |
| F381 | Creator profiles | Open |  |
| F382 | Cloud library sync | Open |  |
| F383 | Team libraries and brand lock | Open |  |
| F384 | Stock integrations | Open |  |
| F385 | Font integration | Open |  |
| F386 | In-app learning | Open |  |
| F387 | Feedback board | Open |  |
| F388 | Offline-first licensing and asset cache | Partial | Downloaded presets are cached locally. License sync remains open. |
| F389 | Local-only mode | Implemented | Local-only mode blocks preset and cutout downloads, including active download processes. Cached presets and installed on-device models stay available. |
| F390 | AI labels and content credentials | Open |  |
| F391 | Cloning safeguards | Open |  |
| F392 | License tracker | Open |  |
| F393 | Copyright risk check | Open |  |
| F394 | Sensitive-content scan | Open |  |
| F395 | Photosensitivity check | Open |  |
| F396 | Accessibility outputs | Open |  |
| F397 | Privacy controls | Open | No configurable telemetry consent or project encryption controls identified. |
| F398 | Enterprise controls | Open |  |
| F399 | Remote and cloud render | Open |  |
| F400 | Browser lite editor | Partial | Editor frontend can open in a browser. Portable native project open and render workflows remain open. |
| F401 | Mobile companion | Open |  |
| F402 | Real-time co-editing | Open |  |
| F403 | Live capture bridge | Open |  |
| F404 | Voice and gesture control | Open |  |
| F405 | Spatial, 360 and VR180 | Open |  |
| F406 | Still-image page | Implemented | Dedicated workspace for still-image adjustments, cropping and PNG export. |
| F407 | Generative 3D previz | Open |  |
