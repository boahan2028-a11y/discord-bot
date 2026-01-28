const { Client, GatewayIntentBits } = require("discord.js");
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  NoSubscriberBehavior,
  AudioPlayerStatus,
  StreamType,
} = require("@discordjs/voice");

const { spawn } = require("child_process");
const ffmpeg = require("ffmpeg-static");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

const player = createAudioPlayer({
  behaviors: { noSubscriber: NoSubscriberBehavior.Stop },
});

let connection = null;
let ytdlpProcess = null;
let ffmpegProcess = null;

// ===== READY =====
client.once("ready", () => {
  console.log(`🎵 Bot online: ${client.user.tag}`);
});

// ===== MESSAGE =====
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.content.startsWith("!")) return;

  const args = message.content.slice(1).trim().split(/ +/);
  const cmd = args.shift()?.toLowerCase();
  const name = message.author.username;

  // ===== GIAO TIẾP =====
  if (cmd === "hello") return message.reply(`👋 Chào con vợ ${name} 😏`);
  if (cmd === "ai") return message.reply("🤖 Gọi anh chi đó, con vợ?");
  if (cmd === "sao") return message.reply("😌 Anh vẫn ổn, còn con vợ thì sao?");
  if (cmd === "yeu") return message.reply("❤️ Yêu thì bật nhạc lên nghe chung nè");
  if (cmd === "ping") return message.reply("🏓 Pong! Bot chạy ổn áp 😎");

  // ===== STOP (FIX EOF) =====
  if (cmd === "stop") {
    try {
      player.stop(true);

      if (connection) {
        connection.destroy();
        connection = null;
      }

      if (ytdlpProcess) {
        ytdlpProcess.kill("SIGKILL");
        ytdlpProcess = null;
      }

      if (ffmpegProcess) {
        ffmpegProcess.kill("SIGKILL");
        ffmpegProcess = null;
      }

      return message.reply("⏹️ Đã dừng nhạc (an toàn)");
    } catch (e) {
      console.error(e);
      return message.reply("⚠️ Dừng nhạc nhưng có lỗi nhỏ");
    }
  }

  // ===== PLAY =====
  if (cmd === "play") {
    const query = args.join(" ");
    if (!query)
      return message.reply("❌ Nhập tên bài hoặc link YouTube / TikTok");

    const vc = message.member.voice.channel;
    if (!vc) return message.reply("❌ Vào voice trước!");

    const target = query.startsWith("http")
      ? query
      : `ytsearch1:${query}`;

    // ===== LẤY THÔNG TIN =====
    const info = spawn("yt-dlp", [
      "--print",
      "%(title)s||%(webpage_url)s",
      target,
    ]);

    let title = "";
    let url = "";

    info.stdout.on("data", (d) => {
      const out = d.toString().trim();
      if (out.includes("||")) [title, url] = out.split("||");
    });

    info.on("close", () => {
      if (!url) return message.reply("❌ Không tìm được bài");

      // ===== STREAM =====
      ytdlpProcess = spawn("yt-dlp", [
        "-f",
        "bestaudio",
        "--no-playlist",
        "-o",
        "-",
        url,
      ]);

      ffmpegProcess = spawn(ffmpeg, [
        "-loglevel", "quiet",
        "-i", "pipe:0",
        "-vn",
        "-ar", "48000",
        "-ac", "2",
        "-c:a", "libopus",
        "-b:a", "128k",
        "-f", "ogg",
        "pipe:1",
      ]);

      // 🔒 CHỐNG EOF
      ytdlpProcess.stdout.on("error", () => {});
      ffmpegProcess.stdin.on("error", () => {});
      ffmpegProcess.stdout.on("error", () => {});
      ytdlpProcess.on("error", () => {});
      ffmpegProcess.on("error", () => {});

      ytdlpProcess.stdout.pipe(ffmpegProcess.stdin);

      const resource = createAudioResource(ffmpegProcess.stdout, {
        inputType: StreamType.OggOpus,
      });

      connection = joinVoiceChannel({
        channelId: vc.id,
        guildId: message.guild.id,
        adapterCreator: message.guild.voiceAdapterCreator,
        selfDeaf: false,
      });

      connection.subscribe(player);
      player.play(resource);

      player.once(AudioPlayerStatus.Playing, () => {
        message.channel.send(`🎶 **Đang phát:** ${title}`);
      });
    });
  }
});

// ===== LOGIN =====
client.login("MTQ2NTY5MDYzNTgxMzI1NzIyNw.GB5z5A._hbKxmqRNSZx_ozl12xeeZz-zdmlAdatrURtFo");
