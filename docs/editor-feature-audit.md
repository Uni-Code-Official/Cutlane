# Cutlane editing feature audit and implementation order

Use the [407-feature blueprint coverage](master-blueprint-coverage.md) for current development and release status. The [204-item matrix](editor-feature-matrix.md) uses the IDs in this earlier editor audit.

The screenshots establish the current panel problem and the requested ratio-menu placement. CapCut's public documentation and current editor manuals establish comparable workflows. This is a Cutlane backlog, with features grouped in build order. A checklist entry represents a distinct behavior or acceptance criterion. The status is updated against the implementation.

## Cutlane 0.3 implementation snapshot

- **Media and timeline.** Pointer-based media drops preserve Explorer imports. The timeline accepts video, stills and audio, creates tracks at insertion guides or on occupied visual lanes, and uses the highest visual track as foreground. Project validation has no fixed counts for media, clips, tracks or keys. The browser renders clips near the visible horizontal range. Large renders are still subject to the operating system's command-line, process, disk and memory limits.
- **Properties and canvas.** Clip selection switches the right panel to clip properties. The panel includes position, scale, rotation, opacity, fit/fill, flips, crop, speed, gain/fades, basic color and the applied effect stack. The viewer's ratio menu sets project aspect and resolution. Original uses the selected source where available. Custom accepts even dimensions from 240 to 3840 pixels.
- **Animation and transitions.** Position, scale, rotation and opacity use independent keyframe channels for video and images. Alt+K toggles the group. Alt+Left and Alt+Right move between keys. Transitions can be dropped on adjacent visual clips and use an editable overlap, shortening the affected track by the overlap. Cross Dissolve and Wipe Right apply to image and video pairs, including mixed pairs. Effects and filters are attached to timeline clips. Earlier projects with effects tracks still open.
- **Remaining work.** Items not delivered by the workflows above or already listed in the README remain backlog. Important next areas include advanced masks and color, more transition types and alignment, media bins, linked editing, very large-project export, the native compositor, and low-end Windows profiling. An item stays open until it is implemented and verified.

## 1. Media import and organization

001. Drag video from the bin to the timeline.
002. Drag a still image from the bin to the timeline.
003. Drag audio from its bin to an audio lane.
004. Preserve Explorer file drops into the desktop app.
005. Show a drag preview that follows the pointer.
006. Display compatible and invalid drop zones.
007. Cancel a drag with Escape or pointer cancellation.
008. Let the plus button add an asset without dragging.
009. Select and double-click an asset to insert it.
010. Place the imported clip at the drop time.
011. Accept a multi-file picker selection without silently truncating it.
012. Keep successfully imported files when others fail.
013. Show the filename in each import error.
014. Read media duration and dimensions from the file.
015. Distinguish images, audio and video.
016. Preserve files with Unicode names.
017. Relink a missing source without replacing its timeline edits.
018. Search assets by name.
019. Sort assets by name, duration and time added.
020. Support folders, bins and labels.
021. Add favorites for reusable media.
022. Import image sequences as a single asset.
023. Add source preview and source in/out points.
024. Import separate audio, image and video selections in one pass.

## 2. Tracks, layers and timeline editing

025. Remove the fixed clip-count limit.
026. Remove the fixed track-count limit.
027. Remove the fixed media-count limit.
028. Keep ruler labels available as the user scrolls to late time ranges.
029. Render upper visual tracks in front in the viewer.
030. Render upper visual tracks in front in the exported file.
031. Create a video layer by dropping above or between compatible tracks.
032. Create an audio lane by dropping into a new-track zone.
033. Support still images and video on the same visual tracks.
034. Move existing clips to another compatible track.
035. Create a layer by dragging an existing clip into a new-track zone.
036. Keep an occupied video lane from silently replacing a clip.
037. Keep locked tracks protected during drops and trims.
038. Provide track mute.
039. Provide track visibility.
040. Provide track lock.
041. Reorder visual tracks.
042. Reorder audio tracks.
043. Rename tracks.
044. Remove empty tracks and protect tracks with content.
045. Add tracks using the toolbar.
046. Move a clip with undoable transactions.
047. Trim a clip from the head.
048. Trim a clip from the tail.
049. Split at the playhead.
050. Duplicate and delete a clip.
051. Snap to clip boundaries and the playhead.
052. Temporarily bypass snapping with a modifier.
053. Ripple downstream edits on the same track.
054. Toggle thumbnails or waveforms on dense timelines.
055. Add box and multi-selection.
056. Add linked audio/video selections.
057. Group and ungroup clips.
058. Lift a range without closing the gap.
059. Extract a range and close the gap.
060. Add slip and slide tools.
061. Add rolling trim between neighboring clips.
062. Add insert and overwrite edit modes.
063. Add track targeting and sync locks.
064. Pan, zoom and fit the whole timeline.
065. Add zoom around the playhead and pointer.
066. Add named markers and marker navigation.
067. Add in/out range markers.
068. Add loop playback of a marked range.
069. Add clip, track and marker context menus.
070. Add timeline edge auto-scroll during drags.

## 3. Clip properties, canvas and viewer

071. Open clip properties whenever a timeline clip is explicitly selected.
072. Show project details when the timeline selection is cleared.
073. Keep drawing and seeking responsive while the Inspector stays open.
074. Use type-specific tabs for visual, audio, text and transition selections.
075. Edit X position.
076. Edit Y position.
077. Edit uniform scale.
078. Edit rotation.
079. Edit opacity.
080. Provide fit and fill framing.
081. Reset the selected clip's transform.
082. Edit constant playback speed.
083. Edit an audio clip's gain.
084. Use dB display for audio gain.
085. Add adjustable audio fade in and out.
086. Align a clip to canvas edges and center.
087. Add flip horizontal and vertical.
088. Add crop with in-viewer handles.
089. Add independently linked or unlinked X/Y scale.
090. Add anchor/pivot controls.
091. Add blend modes.
092. Add shape masks and feather controls.
093. Add chroma key with threshold and spill controls.
094. Add automatic background removal.
095. Add retouch only after original processing supports it.
096. Add stabilization analysis and preview.
097. Add project and source aspect-ratio readouts.
098. Open the ratio chooser from the preview transport bar.
099. Match the source aspect with Original.
100. Directly select landscape, portrait and square ratios.
101. Include 4:3, 3:4, 2:1, 2.35:1 and 1.85:1.
102. Set canvas resolution from the ratio menu.
103. Set custom even pixel dimensions.
104. Apply canvas changes to export dimensions.
105. Keep preview playback quality controls independent of output resolution.
106. Add safe-area guides.
107. Add zoom, pan and viewer fullscreen.
108. Add frame stepping.
109. Add freeze frame and snapshot.
110. Add comparison view for graded and original shots.

## 4. Keyframes, transitions and effects

111. Add a keyboard shortcut for transform keyframes.
112. Show a diamond next to keyframeable position controls.
113. Show diamonds next to scale, rotation and opacity.
114. Highlight a diamond when an exact key exists at the playhead.
115. Navigate to the previous and next animation keys.
116. Edit a property at a keyframe without changing unrelated properties.
117. Let exact-key removal leave other property channels intact.
118. Keep interpolation after splitting or trimming a clip.
119. Preserve animation values across save and reopen.
120. Apply animation in both the viewer and the renderer.
121. Add hold, linear and smooth interpolation.
122. Add an editable Bezier curve and easing presets.
123. Add keyframe copy, paste and multi-selection.
124. Add an in/out animation preset library.
125. Support speed curves and ramp handles.
126. Drag a transition preset onto a shared cut.
127. Support video to video transitions.
128. Support video to image and image to video transitions.
129. Support image to image transitions.
130. Reject a drop on a locked lane or an unrelated gap.
131. Show a distinct selectable transition bracket.
132. Edit transition duration.
133. Remove or replace a transition.
134. Provide cross dissolve.
135. Provide a directional wipe.
136. Add dip through black and other transition families.
137. Add center, start and end alignment with handle diagnostics.
138. Preserve transition metadata on reopen and undo.
139. Drag an effect onto a visual timeline clip.
140. Apply a filter to the selected visual clip.
141. Preserve reusable source asset metadata when applying an effect.
142. Keep effect settings local to the edited clip.
143. Reorder and remove stacked effects.
144. Bypass an individual effect.
145. Add effect amount where the effect supports it.
146. Add clip-level color correction.
147. Add temperature, tint and exposure controls.
148. Add HSL channels and curves.
149. Add LUT import and scopes.
150. Save reusable effect presets.

## 5. Editor completeness, export and performance

151. Add automatic caption generation and manual caption editing.
152. Import and export SRT and VTT captions.
153. Add editable text style, outlines and backgrounds.
154. Add audio peak meters and clipping feedback.
155. Add pan and stereo routing.
156. Add normalization, noise reduction and EQ.
157. Add audio crossfades.
158. Add audio extraction or detach.
159. Add a standalone track mixer.
160. Add reliable draft recovery.
161. Save portable projects with media collection.
162. Report offline sources before export.
163. Support frame-accurate range export.
164. Add export presets, bitrate and codec controls.
165. Expose hardware encoding capability and fallback.
166. Keep completed output safe during failed or canceled export.
167. Add an export queue and retry.
168. Render long timelines in bounded passes to avoid the Windows process argument limit.
169. Use a shared native preview/export compositor with verified color parity.
170. Keep hardware-decoded frames on the GPU when compatible.
171. Use media proxies and originals in their respective workflows.
172. Virtualize timeline clips and tracks.
173. Quantify scrubbing latency and dropped frames on 8 GB Windows hardware.
174. Add keyboard navigation, focus indicators and accessible names.
175. Document shortcuts in an in-app reference.
176. Allow shortcut remapping.
177. Keep an installer and portable Windows build in CI.
178. Exercise a real edited project during Windows CI.
179. Add subject tracking review, re-seed and confidence gaps.
180. Add professional interchange and optional multi-sequence projects.

## Research sources

- CapCut Desktop's help confirms selecting a timeline clip and using diamond controls for animatable properties. The desktop keyframe guide discusses position, zoom, rotation and opacity. [CapCut keyframe troubleshooting](https://www.capcut.com/help/keyframes-in-capcut-pc) · [CapCut desktop keyframe guide](https://www.capcut.com/resource/how-to-add-keyframes-in-capcut)
- CapCut's transition help describes placement between adjacent cuts. Premiere's guide explains clip handles and their implications for transition duration. [CapCut transition help](https://www.capcut.com/help/transitions-in-capcut) · [Adobe transition handles](https://helpx.adobe.com/premiere/desktop/add-video-effects/apply-video-transitions/video-transitions-using-clip-handles.html)
- CapCut documents effect adjustments and broader color correction, including HSL and curves. [CapCut visual effects](https://www.capcut.com/resource/how-to-add-visual-effects-you-can-keep-adjusting) · [CapCut color grading](https://www.capcut.com/resource/capcut-color-grading)
- Kdenlive documents track controls and position on the timeline, resolution and frame-rate project settings, and proxy workflows. [Kdenlive timeline](https://docs.kdenlive.org/en/user_interface/timeline.html) · [Kdenlive project settings](https://docs.kdenlive.org/en/project_and_asset_management/project_settings.html) · [Kdenlive proxies](https://docs.kdenlive.org/en/project_and_asset_management/project_settings/proxy_settings.html)
- Adobe documents separate controls for keyframes, effects and playback shortcuts. Resolve's Edit documentation covers media organization, editing, audio, transitions and effects. [Premiere keyframes](https://helpx.adobe.com/premiere/desktop/add-video-effects/control-effects-and-transitions-using-keyframes/about-keyframes.html) · [Premiere shortcuts](https://helpx.adobe.com/uk/premiere/desktop/get-started/keyboard-shortcuts/default-keyboard-shortcuts.html) · [DaVinci Resolve Edit](https://www.blackmagicdesign.com/products/davinciresolve/edit)
- Tauri documents the Windows conflict between its native drop handler and frontend HTML5 dragging. Cutlane uses pointer events for in-app dragging and preserves the native handler for Explorer imports. [Tauri WebView options](https://v2.tauri.app/reference/javascript/api/namespacewebview/)

## Masking research

- CapCut documents geometric mask presets and position, size, rotation, feather and inversion controls. [CapCut masking](https://www.capcut.com/tools/mask-video-online)
- Premiere documents feather, opacity, expansion and mask combinations. Resolve explains shape windows and their tracking workflow. [Premiere mask refinement](https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/refining-and-combining-masks.html) · [Resolve Color](https://www.blackmagicdesign.com/products/davinciresolve/color)
- Kdenlive documents alpha shape masks, compositing and a separate rotoscoping workflow. [Kdenlive masking](https://docs.kdenlive.org/en/compositing/masking_and_tracking/masking.html)
