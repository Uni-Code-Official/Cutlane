import { Component, type ReactNode } from "react";
import { History } from "lucide-react";

export class EditorRecovery extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="recovery-screen">
        <History size={26} />
        <h1>Cutlane ran into a problem</h1>
        <p>Restart to open the most recent recovery draft from Home.</p>
        <button className="primary" onClick={() => location.reload()}>
          Restart Cutlane
        </button>
      </main>
    );
  }
}
