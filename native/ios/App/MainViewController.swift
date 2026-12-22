import Capacitor

/// The app's web view. Plugins that live in the app itself (not in node_modules) are
/// registered here; Main.storyboard's view controller uses this class.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetDataPlugin())
    }
}
