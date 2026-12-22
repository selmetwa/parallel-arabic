import Capacitor
import WidgetKit

/// Receives the widget's data from the web app (src/lib/helpers/widget.ts), saves it in
/// the App Group the widget reads from, and asks iOS to redraw the widget.
@objc(WidgetDataPlugin)
public class WidgetDataPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetDataPlugin"
    public let jsName = "WidgetData"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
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
}
