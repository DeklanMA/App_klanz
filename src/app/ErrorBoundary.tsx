import { Component, type ReactNode } from 'react';

/** Contains a crash to one window and offers a way back. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  override componentDidCatch(error: unknown) {
    console.error(error);
  }

  override render() {
    if (this.state.error === null) return this.props.children;
    return (
      <button
        type="button"
        className="glass m-4 rounded-2xl px-4 py-3"
        onClick={() => location.reload()}
      >
        Something went wrong. Click to reload.
      </button>
    );
  }
}
