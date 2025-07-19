import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { text } = await request.json();

  const lines = text.split('\n').map(l => l.trim()).filter(l => l !== '');

  const json: {
    title: string;
    target: string;
    duration: string;
    purpose: string;
    scenes: any[];
    end_card: { music?: string; visual?: string };
  } = {
    title: '',
    target: '',
    duration: '',
    purpose: '',
    scenes: [],
    end_card: {}
  };

  let currentScene: any = null;

  for (const line of lines) {
    if (line.startsWith('ストーリーボード')) {
      const titleMatch = line.match(/ストーリーボード: (.*?)\s*\(/);
      const targetMatch = line.match(/ターゲット:\s*(.*?)\)/);
      json.title = titleMatch ? titleMatch[1] : '';
      json.target = targetMatch ? targetMatch[1] : '';
      const durationMatch = line.match(/(\d+秒)/);
      json.duration = durationMatch ? durationMatch[1] : '';
    } else if (line.startsWith('シーン')) {
      if (currentScene) json.scenes.push(currentScene);
      const sceneMatch = line.match(/シーン(\d+)\s*\((.*?)\):\s*(.*)/);
      if (sceneMatch) {
        currentScene = {
          scene: `シーン${sceneMatch[1]}`,
          time: sceneMatch[2],
          theme: sceneMatch[3]
        };
      } else {
        currentScene = null;
      }
    } else if (line.startsWith('映像:') && currentScene) {
      currentScene.visual = line.replace('映像:', '').trim();
    } else if (line.startsWith('ナレーション:') && currentScene) {
      currentScene.narration = line.replace('ナレーション:', '').replace(/^[「『“”]/, '').replace(/[」』“”]$/, '').trim();
    } else if (line.startsWith('テキスト:') && currentScene) {
      currentScene.text = line.replace('テキスト:', '').replace(/^[「『“”]/, '').replace(/[」』“”]$/, '').trim();
    } else if (line.startsWith('ロゴとURL:') && currentScene) {
      currentScene.logo_and_url = line.replace('ロゴとURL:', '').replace(/[「」]/g, '').trim();
    } else if (line.startsWith('エンドカード:')) {
      if (currentScene) json.scenes.push(currentScene);
      currentScene = null;
    } else if (line.startsWith('音楽:') && !currentScene) {
      json.end_card.music = line.replace('音楽:', '').trim();
    } else if (line.startsWith('映像:') && !currentScene) {
      json.end_card.visual = line.replace('映像:', '').replace(/[「」]/g, '').trim();
    } else if (line.startsWith('このCMは')) {
      json.purpose = line.replace('このCMは', '').replace(/。$/, '').trim();
    }
  }

  // 最後のシーンを追加
  if (currentScene) json.scenes.push(currentScene);

  return NextResponse.json({ json }, { status: 200 });
}
