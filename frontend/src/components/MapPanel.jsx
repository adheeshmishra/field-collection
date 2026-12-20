import React from "react";

const SurveyMap = React.lazy(() => import("./SurveyMap"));

export default class MapPanel extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div role="alert">
          <p>
            The map couldn’t load. You can continue entering survey details.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ failed: false })}
          >
            Retry map
          </button>
        </div>
      );
    return (
      <React.Suspense fallback={<p>Loading map…</p>}>
        <SurveyMap {...this.props} />
      </React.Suspense>
    );
  }
}
