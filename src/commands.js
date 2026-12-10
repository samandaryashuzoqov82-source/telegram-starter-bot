
import { InlineKeyboard } from "grammy";
import fs from "node:fs/promises";
import path from "node:path";

// ========================================
// 1. MAXFIY SOZLAMALAR
// ========================================

const ADMIN_ID = Number(process.env.ADMIN_ID || 0);
const MASHXURA_ID = Number(process.env.MASHXURA_ID || 0);

const DATA_FILE = path.join(
  process.cwd(),
  "qorboboga-data.json"
);

// ========================================
// 2. BOT MA'LUMOTLARI
// ========================================

const states = new Map();

let data = {
  letters: [],
  wishes: [],
  gift: null,
  giftMessageSent: false
};

async function loadData() {
  try {
    const content = await fs.readFile(DATA_FILE, "utf8");
    const saved = JSON.parse(content);

    data = {
      ...data,
      ...saved,
      letters: Array.isArray(saved.letters) ? saved.letters : [],
      wishes: Array.isArray(saved.wishes) ? saved.wishes : []
    };
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Ma'lumotlarni o'qishda xato:", error);
    }
    await saveData();
  }
}

async function saveData() {
  await fs.writeFile(
    DATA_FILE,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

const dataReady = loadData();

// ========================================
// 3. KLAVIATURALAR
// ========================================

const userKeyboard = new InlineKeyboard()
  .text("💌 Qorboboga xat yozish", "write_letter")
  .row()
  .text("🎁 Sovg‘a tilaklarim", "write_wish")
  .row()
  .text("🤫 Mening sovg‘am", "my_gift");

const adminKeyboard = new InlineKeyboard()
  .text("📩 Kelgan xatlar", "admin_letters")
  .row()
  .text("🎁 Sovg‘a tanlash", "admin_gifts")
  .row()
  .text("📊 Statistika", "admin_stats");

const gifts = [
  ["🧸 Ayiqcha", "teddy"],
  ["🌹 Gullar", "flowers"],
  ["🌸 Atir", "perfume"],
  ["💍 Taqinchoq", "jewelry"],
  ["🎀 Maxsus sovg‘a", "special"],
  ["🎁 Boshqa sovg‘a", "other"]
];

const giftKeyboard = new InlineKeyboard();

for (const [name, id] of gifts) {
  giftKeyboard.text(name, `gift_${id}`).row();
}

// ========================================
// 4. FOYDALANUVCHILARNI TEKSHIRISH
// ========================================

function isAdmin(ctx) {
  return (
    Number.isSafeInteger(ADMIN_ID) &&
    ADMIN_ID > 0 &&
    ctx.from?.id === ADMIN_ID
  );
}

function isMashxura(ctx) {
  return (
    Number.isSafeInteger(MASHXURA_ID) &&
    MASHXURA_ID > 0 &&
    ctx.from?.id === MASHXURA_ID
  );
}

function isAllowed(ctx) {
  return isAdmin(ctx) || isMashxura(ctx);
}

// ========================================
// 5. ADMIN XABARLARI
// ========================================

async function notifyAdmin(bot, message) {
  if (!ADMIN_ID) {
    console.error("ADMIN_ID hali sozlanmagan.");
    return;
  }

  try {
    await bot.api.sendMessage(ADMIN_ID, message);
  } catch (error) {
    console.error("Admin xabari yuborilmadi:", error);
  }
}

// ========================================
// 6. ASOSIY BUYRUQLAR
// ========================================

export function registerCommands(bot) {

  // Ma'lumotlar yuklanmaguncha bot javob bermaydi.
  bot.use(async (ctx, next) => {
    await dataReady;
    await next();
  });

  // Telegram ID ni ko'rsatish.
  // Bu buyruq barcha foydalanuvchilar uchun ochiq.
  bot.command("id", async (ctx) => {
    await ctx.reply(
      `Telegram ID: ${ctx.from.id}\n\n` +
      "ID raqamingizni saqlab qo‘ying. ❤️"
    );
  });

  // START
  bot.command("start", async (ctx) => {
    states.delete(ctx.from.id);

    if (isAdmin(ctx)) {
      return ctx.reply(
        "🎅 Assalomu alaykum, Qorbobo!\n\n" +
        "Mashxuraning xatlari va sovg‘alarini shu yerdan boshqarasiz. ❤️",
        { reply_markup: adminKeyboard }
      );
    }

    if (!isMashxura(ctx)) {
      return ctx.reply(
        "🔒 Bu maxsus bot faqat taklif etilgan inson uchun.\n\n" +
        "Kirish hozircha siz uchun ochiq emas. ❤️"
      );
    }

    return ctx.reply(
      `❤️ Salom, Mashxura! ❤️

Senga atab kichkina bir mo‘jiza tayyorlangan... 🎄

Mashxura, bu yil Qorbobo seni ham esidan chiqarmadi. Balki bu safar yangi yil sen uchun odatdagidan ham go‘zalroq o‘tar...

Chunki ba'zi insonlar oddiy sovg‘alardan ham ko‘ra ko‘proq mehr, e'tibor va chiroyli xotiralarga loyiq. ❤️

Bugun sening barcha tilaklaringni eshitishga tayyor bir Qorbobo bor. 🎅

Qani, yuragingdagi tilaklarni menga aytasanmi? 💌

With love, Secret Santa ❤️`,
      { reply_markup: userKeyboard }
    );
  });

  // ADMIN
  bot.command("admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.reply("⛔ Bu buyruq faqat Qorbobo uchun.");
    }

    return ctx.reply(
      "🎅 Qorbobo boshqaruv paneli:",
      { reply_markup: adminKeyboard }
    );
  });

  // XATLARNI KO'RISH
  bot.command("letters", async (ctx) => {
    if (!isAdmin(ctx)) return;

    if (data.letters.length === 0) {
      return ctx.reply("📭 Hozircha xatlar kelmagan.");
    }

    for (const letter of data.letters.slice(-10).reverse()) {
      await ctx.reply(
        `💌 Mashxuraning xati:\n\n${letter.text}\n\n📅 ${letter.date}`
      );
    }
  });

  // ========================================
  // 7. MASHXURA TUGMALARI
  // ========================================

  bot.callbackQuery("write_letter", async (ctx) => {
    if (!isMashxura(ctx)) {
      return ctx.answerCallbackQuery({
        text: "Kirish yopiq."
      });
    }

    states.set(ctx.from.id, "letter");

    await ctx.answerCallbackQuery();

    return ctx.reply(
      "💌 Aziz Mashxura, Qorbobo seni tinglashga tayyor.\n\n" +
      "Yuragingdagi gaplarni, tilaklaringni va yangi yil orzularingni yozib yubor. ❤️"
    );
  });

  bot.callbackQuery("write_wish", async (ctx) => {
    if (!isMashxura(ctx)) {
      return ctx.answerCallbackQuery({
        text: "Kirish yopiq."
      });
    }

    states.set(ctx.from.id, "wish");

    await ctx.answerCallbackQuery();

    return ctx.reply(
      "🎁 Mashxura, qanday sovg‘a olishni xohlaysan?\n\n" +
      "O‘zing istagan sovg‘ani yoz. Qorbobo buni sir saqlaydi. 🤫"
    );
  });

  bot.callbackQuery("my_gift", async (ctx) => {
    if (!isMashxura(ctx)) {
      return ctx.answerCallbackQuery({
        text: "Kirish yopiq."
      });
    }

    await ctx.answerCallbackQuery();

    return ctx.reply(
      "🤫 Qorbobo sen uchun kichkina bir sir tayyorlamoqda...\n\n" +
      "Sovg‘ang hozircha sir! 🎁❤️",
      { reply_markup: userKeyboard }
    );
  });

  // ========================================
  // 8. ADMIN TUGMALARI
  // ========================================

  bot.callbackQuery("admin_letters", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
    }

    await ctx.answerCallbackQuery();

    if (data.letters.length === 0) {
      return ctx.reply("📭 Hozircha xatlar yo‘q.");
    }

    for (const letter of data.letters.slice(-10).reverse()) {
      await ctx.reply(
        `💌 Mashxuraning xati:\n\n${letter.text}\n\n📅 ${letter.date}`
      );
    }
  });

  bot.callbackQuery("admin_gifts", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
    }

    await ctx.answerCallbackQuery();

    return ctx.reply(
      "🎁 Mashxura uchun sovg‘ani tanlang:",
      { reply_markup: giftKeyboard }
    );
  });

  bot.callbackQuery("admin_stats", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
    }

    await ctx.answerCallbackQuery();

    return ctx.reply(
      `📊 Qorbobo statistikasi

💌 Xatlar: ${data.letters.length}
🎁 Sovg‘a tilaklari: ${data.wishes.length}
🎀 Sovg‘a tanlangan: ${data.gift ? "Ha" : "Yo‘q"}
📨 Sirli xabar yuborilgan: ${data.giftMessageSent ? "Ha" : "Yo‘q"}`
    );
  });

  // ========================================
  // 9. SOVG'A TANLASH
  // ========================================

  for (const [name, id] of gifts) {
    bot.callbackQuery(`gift_${id}`, async (ctx) => {
      if (!isAdmin(ctx)) {
        return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
      }

      data.gift = {
        id,
        name,
        date: new Date().toLocaleString("uz-UZ")
      };

      data.giftMessageSent = false;

      await saveData();
      await ctx.answerCallbackQuery({ text: "Sovg‘a tanlandi!" });

      return ctx.reply(
        `🎁 Tanlangan sovg‘a: ${name}\n\n` +
        "Mashxuraga sirli xabar yuborilsinmi?",
        {
          reply_markup: new InlineKeyboard()
            .text("❤️ Ha, xabar yuborish", "send_gift_message")
            .row()
            .text("🔙 Boshqaruv paneli", "back_admin")
        }
      );
    });
  }

  // MASHXURAGA SIRLI XABAR
  bot.callbackQuery("send_gift_message", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
    }

    if (!MASHXURA_ID || !data.gift) {
      return ctx.answerCallbackQuery({
        text: "Mashxura ID yoki sovg‘a sozlanmagan."
      });
    }

    if (data.giftMessageSent) {
      return ctx.answerCallbackQuery({
        text: "Xabar oldin yuborilgan."
      });
    }

    try {
      await bot.api.sendMessage(
        MASHXURA_ID,
        `🎀 Mashxura, senga Qorbobodan maxsus xabar bor!

Sening uchun bir sovg‘a tanlandi. Lekin nima ekanini hozircha aytmayman... 🤫❤️

Yangi yil mo‘jizasi seni kutmoqda! 🎄`
      );

      data.giftMessageSent = true;
      await saveData();

      await ctx.answerCallbackQuery({
        text: "Xabar yuborildi!"
      });

      return ctx.reply(
        "❤️ Mashxuraga sirli xabar yuborildi."
      );
    } catch (error) {
      console.error("Sovg‘a xabari xatosi:", error);

      return ctx.answerCallbackQuery({
        text: "Xabar yuborilmadi."
      });
    }
  });

  // ADMIN PANELGA QAYTISH
  bot.callbackQuery("back_admin", async (ctx) => {
    if (!isAdmin(ctx)) {
      return ctx.answerCallbackQuery({ text: "Ruxsat yo‘q." });
    }

    await ctx.answerCallbackQuery();

    return ctx.reply(
      "🎅 Qorbobo boshqaruv paneli:",
      { reply_markup: adminKeyboard }
    );
  });

  // ========================================
  // 10. MATNLARNI QABUL QILISH
  // ========================================

  bot.on("message:text", async (ctx) => {
    const userId = ctx.from.id;
    const state = states.get(userId);

    if (!state) {
      if (!isAllowed(ctx)) return;

      return ctx.reply(
        "Menyudan kerakli bo‘limni tanlang.",
        {
          reply_markup: isAdmin(ctx)
            ? adminKeyboard
            : userKeyboard
        }
      );
    }

    if (!isMashxura(ctx)) {
      states.delete(userId);
      return;
    }

    const text = ctx.message.text.trim();

    if (text.length < 2) {
      return ctx.reply("Iltimos, biroz batafsilroq yozing. ❤️");
    }

    if (text.length > 4000) {
      return ctx.reply(
        "Xabaringiz juda uzun. 4000 belgigacha yozing."
      );
    }

    const date = new Date().toLocaleString("uz-UZ");

    if (state === "letter") {
      data.letters.push({ text, date });
      await saveData();

      states.delete(userId);

      await notifyAdmin(
        bot,
        `💌 MASHXURADAN YANGI XAT!

${text}

📅 ${date}`
      );

      return ctx.reply(
        "💌 Xating Qorboboga yetib bordi, Mashxura!\n\n" +
        "Har bir tilaging e'tibor bilan o‘qiladi. ❤️🎅",
        { reply_markup: userKeyboard }
      );
    }

    if (state === "wish") {
      data.wishes.push({ text, date });
      await saveData();

      states.delete(userId);

      await notifyAdmin(
        bot,
        `🎁 MASHXURANING SOVG‘A TILAGI!

${text}

📅 ${date}`
      );

      return ctx.reply(
        "🎁 Tilaging Qorboboga yetib bordi!\n\n" +
        "Endi bu kichkina sirimiz bo‘lib qoladi. 🤫❤️",
        { reply_markup: userKeyboard }
      );
    }
  });

  console.log("[bot] Qorboboga Maktub buyruqlari tayyor.");
}
