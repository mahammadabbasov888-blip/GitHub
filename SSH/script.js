const $ = id => document.getElementById(id);

let generatedConfig = "";
let generatedCommand = "";

function updateAuthFields() {
  const mode = $("auth").value;

  $("passwordInfo").classList.toggle("hidden", mode !== "password");
  $("keyFields").classList.toggle("hidden", mode !== "key");
  $("noUserInfo").classList.toggle("hidden", mode !== "none");
  $("username").disabled = mode === "none";
}

$("auth").addEventListener("change", updateAuthFields);

function generateConfig() {
  const displayName = $("displayName").value.trim();
  const host = $("host").value.trim();
  const port = Number($("port").value);
  const username = $("username").value.trim();
  const mode = $("auth").value;
  const keyPath = $("keyPath").value.trim();

  if (!displayName) {
    throw new Error("Введите отображаемое имя.");
  }

  const alias = displayName
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-");

  if (!alias) {
    throw new Error("Имя профиля должно содержать латинские буквы или цифры.");
  }

  if (!host || /\s/.test(host) || /[;#]/.test(host)) {
    throw new Error("Введите корректный хост или IP.");
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Порт должен быть от 1 до 65535.");
  }

  if (mode !== "none" && (!username || /[\s\r\n]/.test(username))) {
    throw new Error("Введите корректное имя пользователя.");
  }

  if (mode === "key" && (!keyPath || /[\r\n]/.test(keyPath))) {
    throw new Error("Введите путь к файлу приватного ключа.");
  }

  const lines = [
    `Host ${alias}`,
    `    HostName ${host}`,
    `    Port ${port}`
  ];

  if (mode !== "none") {
    lines.push(`    User ${username}`);
  }

  if (mode === "password") {
    lines.push("    PreferredAuthentications password,keyboard-interactive");
  }

  if (mode === "key") {
    const escapedPath = keyPath
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"');

    lines.push(`    IdentityFile "${escapedPath}"`);
    lines.push("    IdentitiesOnly yes");
  }

  lines.push("    StrictHostKeyChecking ask");

  generatedConfig = lines.join("\n") + "\n";

  generatedCommand = mode === "none"
    ? `ssh -p ${port} ${host}`
    : `ssh ${alias}`;

  $("output").textContent = generatedConfig;
  $("command").textContent = generatedCommand;
  $("status").textContent = "Конфигурация создана";

  return generatedConfig;
}

$("generate").addEventListener("click", () => {
  try {
    generateConfig();
  } catch (error) {
    $("status").textContent = error.message;
    $("status").style.color = "#ff9999";
  }
});

async function copyText(value) {
  if (!value) {
    throw new Error("Сначала создай конфигурацию.");
  }

  await navigator.clipboard.writeText(value);
  $("status").textContent = "Скопировано!";
  $("status").style.color = "#a7e8c1";
}

$("copy").addEventListener("click", async () => {
  try {
    if (!generatedConfig) generateConfig();
    await copyText(generatedConfig);
  } catch (error) {
    $("status").textContent = error.message;
  }
});

$("copyCommand").addEventListener("click", async () => {
  try {
    if (!generatedConfig) generateConfig();
    await copyText(generatedCommand);
  } catch (error) {
    $("status").textContent = error.message;
  }
});

$("download").addEventListener("click", () => {
  try {
    if (!generatedConfig) generateConfig();

    const blob = new Blob(
      [generatedConfig],
      { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "config";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    $("status").textContent = "Файл config скачан!";
  } catch (error) {
    $("status").textContent = error.message;
  }
});

updateAuthFields();
