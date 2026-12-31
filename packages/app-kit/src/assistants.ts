/** 名前と URL が入った状態で、Claude のコネクタの追加の画面を開く */
export const claudeConnectorUrl = (name: string, url: string) =>
	`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(name)}&connectorUrl=${encodeURIComponent(url)}`;

// ChatGPT には、値を入れて開けるリンクがない。使えるプランも変わるので、公式の手順を開く
export const CHATGPT_CONNECT_GUIDE =
	"https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt";
