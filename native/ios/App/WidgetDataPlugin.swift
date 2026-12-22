import Capacitor
import WidgetKit

/// Receives the widget's data from the web app (src/lib/helpers/widget.ts), saves it in
/// the App Group the widget reads from, and asks iOS to redraw the widget.
@objc(WidgetDataPlugin)
public class WidgetDataPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetDataPlugin"
    public let jsName = "WidgetData"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "installed", returnType: CAPPluginReturnPromise)
    ]

    /// Must match the App Group on both the App and the widget target, and WidgetStore in the widget.
    static let appGroup = "group.com.parallelarabic.app"
    static let key = "widgetData"

    @objc func set(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json is required")
            return
        }
        guard let defaults = UserDefaults(suiteName: Self.appGroup) else {
            call.reject("App Group \(Self.appGroup) is not set up")
            return
        }
        defaults.set(json, forKey: Self.key)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// Whether the learner has the widget on a home screen, so the app stops suggesting it.
    @objc func installed(_ call: CAPPluginCall) {
        WidgetCenter.shared.getCurrentConfigurations { result in
            switch result {
            case .success(let widgets):
                call.resolve(["installed": !widgets.isEmpty])
            case .failure(let error):
                call.reject(error.localizedDescription)
            }
        }
    }
}
