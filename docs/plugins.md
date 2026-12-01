# Cutlane plugin API 1

Author a UTF-8 JSON manifest and save it as `your-plugin.cutlane-plugin.json`. Open the puzzle icon in the editor and choose **Open plugin manifest**. Review the requested permissions, approve the install, then open one of the plugin’s panels. You can disable or remove a plugin from the same menu. An updated manifest goes through permission review again.

[Caption Workbench](../plugins/caption-workbench.cutlane-plugin.json) is a working example. It declares a caption library and exposes its actions in two editor panels.

## Manifest

| Key | Value |
| --- | --- |
| `apiVersion` | `1` |
| `id` | Unique lowercase ID starting with a letter, with digits and hyphens allowed |
| `name` | Display name |
| `version` | Three-part version such as `1.0.0` |
| `permissions` | Exactly the permissions required by your actions |
| `libraries` | Named collections of actions. Each library has an `id` and an `actions` object keyed by action ID. |
| `panels` | Each panel has an `id`, `title`, `slot`, `library` ID, and list of `actions` to show. |

Set a panel’s `slot` to `library` for the left pane, `inspector` for the right pane, or `toolbar` for a panel below the editor toolbar. Multiple panels can use the same library.

## Actions and permissions

| Action | Required permissions | Behavior |
| --- | --- | --- |
| `timeline.marker` | `timeline.markers` | Adds a marker at the current playhead. Provide a `label`, marker `name`, and hex `color`. |
| `captions.import` | `timeline.captions` | Opens an SRT or WebVTT selected by the user. Parses it in a worker and adds editable captions relative to the playhead. Provide a `label`. |
| `captions.transcribe` | `timeline.captions`, `media.transcribe` | Transcribes the selected clip with the installed Windows desktop speech recognizer. Provide a `label`. The job reports progress and can be canceled in **Jobs**. |

Automatic captions process up to 30 minutes of selected audio per job. Language availability and recognition quality depend on the Windows desktop speech recognizer. Review the resulting editable captions before export.

## Execution model

Version 1 manifests declare UI and refer to actions already implemented by Cutlane. Plugins receive no file paths, credentials, media bytes, or direct native commands. Cutlane maps each action to an approved capability and performs the operation on the current project or explicitly selected file. Plugins cannot supply code, HTML, system commands, or network destinations. Installing a manifest adds no startup action. Disabling or removing it cancels its pending jobs.
