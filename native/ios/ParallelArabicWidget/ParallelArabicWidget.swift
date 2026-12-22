import SwiftUI
import WidgetKit

// MARK: - Data saved by the app (WidgetDataPlugin), as sent by /api/widget

struct DayWord: Codable {
    let day: String // YYYY-MM-DD
    let arabic: String
    let transliteration: String
    let english: String
}

struct WidgetPayload: Codable {
    let streak: Int
    let freezes: Int
    let lastActiveDay: String? // YYYY-MM-DD, the learner's time
    let words: [DayWord]
}

enum WidgetStore {
    /// Same as WidgetDataPlugin.appGroup / .key in the app.
    static let appGroup = "group.com.parallelarabic.app"
    static let key = "widgetData"

    static func load() -> WidgetPayload? {
        guard let json = UserDefaults(suiteName: appGroup)?.string(forKey: key),
              let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WidgetPayload.self, from: data)
    }
}

// MARK: - Days

private let dayFormatter: DateFormatter = {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f
}()

private func dayKey(_ date: Date) -> String {
    dayFormatter.timeZone = .current
    return dayFormatter.string(from: date)
}

/// Whole days from key `a` to key `b`.
private func daysBetween(_ a: String, _ b: String) -> Int? {
    dayFormatter.timeZone = TimeZone(identifier: "UTC")
    defer { dayFormatter.timeZone = .current }
    guard let da = dayFormatter.date(from: a), let db = dayFormatter.date(from: b) else { return nil }
    return Int((db.timeIntervalSince(da) / 86_400).rounded())
}

// MARK: - Timeline

enum StreakState {
    case doneToday
    case notYet // still alive, but nothing done today
    case none
}

struct WordEntry: TimelineEntry {
    let date: Date
    let streak: Int
    let state: StreakState
    let word: DayWord?
}

/// Same rule as liveStreak in src/lib/helpers/streak.ts.
func makeEntry(at date: Date, from payload: WidgetPayload?) -> WordEntry {
    guard let payload else { return WordEntry(date: date, streak: 0, state: .none, word: nil) }
    let today = dayKey(date)

    var streak = payload.streak
    var state = StreakState.none
    if streak > 0, let last = payload.lastActiveDay, let gap = daysBetween(last, today) {
        if gap <= 0 {
            state = .doneToday
        } else if gap - 1 <= payload.freezes {
            state = .notYet
        } else {
            streak = 0
        }
    } else {
        streak = 0
    }

    // Today's word; past the last day sent, keep showing the last one.
    let word = payload.words.first { $0.day == today }
        ?? payload.words.last { $0.day < today }
        ?? payload.words.first
    return WordEntry(date: date, streak: streak, state: state, word: word)
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> WordEntry {
        WordEntry(
            date: Date(),
            streak: 5,
            state: .doneToday,
            word: DayWord(day: "", arabic: "صَباح الخير", transliteration: "saba7 el kheer", english: "good morning")
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (WordEntry) -> Void) {
        let payload = WidgetStore.load()
        completion(payload == nil ? placeholder(in: context) : makeEntry(at: Date(), from: payload))
    }

    /// One entry now and one at each of the next 7 midnights, so the word and the
    /// streak state change on their own while the app stays closed.
    func getTimeline(in context: Context, completion: @escaping (Timeline<WordEntry>) -> Void) {
        let payload = WidgetStore.load()
        let calendar = Calendar.current
        let now = Date()
        var entries = [makeEntry(at: now, from: payload)]
        var midnight = calendar.startOfDay(for: now)
        for _ in 0..<7 {
            guard let next = calendar.date(byAdding: .day, value: 1, to: midnight) else { break }
            midnight = next
            entries.append(makeEntry(at: midnight, from: payload))
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

// MARK: - Views

private let brand = Color(red: 0x36 / 255, green: 0x54 / 255, blue: 0x63 / 255)

private extension View {
    @ViewBuilder func widgetBackground(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(color, for: .widget)
        } else {
            background(color)
        }
    }
}

struct StreakView: View {
    let entry: WordEntry

    var body: some View {
        HStack(spacing: 4) {
            // A faded flame until they've studied today.
            Text("🔥").opacity(entry.state == .doneToday ? 1 : 0.45)
            Text("\(entry.streak)").font(.system(size: 22, weight: .bold, design: .rounded))
        }
        .foregroundColor(.white)
    }
}

private func streakNote(_ state: StreakState) -> String {
    switch state {
    case .doneToday: return "Done today"
    case .notYet: return "Practise today"
    case .none: return "Start a streak"
    }
}

struct SmallView: View {
    let entry: WordEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            StreakView(entry: entry)
            Spacer(minLength: 0)
            if let word = entry.word {
                Text(word.arabic)
                    .font(.system(size: 24, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                Text(word.english)
                    .font(.caption)
                    .lineLimit(1)
                    .opacity(0.8)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            } else {
                Text("Open the app to get your word of the day").font(.caption)
            }
        }
        .foregroundColor(.white)
        .padding(2)
        .widgetBackground(brand)
    }
}

struct MediumView: View {
    let entry: WordEntry

    var body: some View {
        HStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                StreakView(entry: entry)
                Text(streakNote(entry.state)).font(.caption).opacity(0.8)
            }
            .frame(width: 92, alignment: .leading)

            if let word = entry.word {
                VStack(alignment: .trailing, spacing: 3) {
                    Text("Word of the day").font(.caption2).opacity(0.7)
                    Text(word.arabic)
                        .font(.system(size: 28, weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                    Text(word.transliteration).font(.subheadline).opacity(0.85).lineLimit(1)
                    Text(word.english).font(.subheadline).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .trailing)
            } else {
                Text("Open the app to get your word of the day")
                    .font(.subheadline)
                    .frame(maxWidth: .infinity)
            }
        }
        .foregroundColor(.white)
        .widgetBackground(brand)
    }
}

struct WidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: WordEntry

    var body: some View {
        switch family {
        case .systemMedium: MediumView(entry: entry)
        default: SmallView(entry: entry)
        }
    }
}

@main
struct ParallelArabicWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ParallelArabicWidget", provider: Provider()) { entry in
            WidgetView(entry: entry)
        }
        .configurationDisplayName("Streak & word of the day")
        .description("Your streak, and a new word in your dialect every day.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
