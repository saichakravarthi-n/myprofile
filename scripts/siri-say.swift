import AppKit
import AVFoundation
import Foundation

let voiceId = "com.apple.siri.natural.Akash"

guard CommandLine.arguments.count >= 3 else {
  fputs("usage: siri-say <outfile.caf> <text>\n", stderr)
  exit(1)
}

let outURL = URL(fileURLWithPath: CommandLine.arguments[1])
let text = CommandLine.arguments.dropFirst(2).joined(separator: " ")

func loadSiriVoice() -> AVSpeechSynthesisVoice? {
  let deadline = Date().addingTimeInterval(20)
  repeat {
    let voices = AVSpeechSynthesisVoice.speechVoices()
    if let match = voices.first(where: { $0.identifier == voiceId })
      ?? voices.first(where: { $0.identifier.lowercased().contains("siri.natural.akash") })
    {
      return match
    }
    RunLoop.current.run(mode: .default, before: Date(timeIntervalSinceNow: 0.25))
  } while Date() < deadline
  return AVSpeechSynthesisVoice(identifier: voiceId)
}

guard let voice = loadSiriVoice() else {
  let listed = AVSpeechSynthesisVoice.speechVoices()
    .filter { $0.identifier.lowercased().contains("siri") || $0.language.hasPrefix("en-IN") }
    .map { "\($0.name) \($0.identifier)" }
    .joined(separator: "\n")
  fputs("Siri voice \(voiceId) is not installed.\n\(listed)\n", stderr)
  exit(2)
}

let utterance = AVSpeechUtterance(string: text)
utterance.voice = voice
utterance.rate = 0.44

let synth = AVSpeechSynthesizer()
let semaphore = DispatchSemaphore(value: 0)
var file: AVAudioFile?
var writeError: String?

synth.write(utterance) { buffer in
  guard let pcm = buffer as? AVAudioPCMBuffer else { return }
  if pcm.frameLength == 0 {
    semaphore.signal()
    return
  }
  do {
    if file == nil {
      file = try AVAudioFile(forWriting: outURL, settings: pcm.format.settings)
    }
    try file?.write(from: pcm)
  } catch {
    writeError = String(describing: error)
    semaphore.signal()
  }
}

while semaphore.wait(timeout: .now() + .milliseconds(50)) == .timedOut {
  RunLoop.current.run(mode: .default, before: Date(timeIntervalSinceNow: 0.05))
}

if let writeError {
  fputs("\(writeError)\n", stderr)
  exit(3)
}
if file == nil {
  fputs("Siri voice produced no audio.\n", stderr)
  exit(4)
}
