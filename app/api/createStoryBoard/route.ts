import { access } from "fs";
import { NextResponse } from "next/server";

let cachedAccessToken: string | null = null;

export async function POST(request: Request) {
  const { text } = await request.json();
    // /api/routeを呼び出してaccess tokenを取得する
    if (!text) {
    return NextResponse.json({ message: "テキストが提供されていません" }, { status: 400 });
  }
  if (!cachedAccessToken) {
    const authResponse = await fetch('http://localhost:3000/api/auth', {
      method: 'GET',
    });
    if (!authResponse.ok) {
      return NextResponse.json({ message: "認証に失敗しました" }, { status: authResponse.status });
    }
    const data = await authResponse.json();
    cachedAccessToken = data.access_token;
    if (!cachedAccessToken) {
      return NextResponse.json({ message: "アクセストークンが取得できませんでした" }, { status: 500 });
    }
  }

  // ここでtextを使って処理を行う
  // 例: ストーリーボード生成ロジックなど
  const entirePrompt = `${text}、鉛筆手描き風の細いラインアート、白黒で、塗りつぶしはなし。人物が出てくる場合には日本人にする。`;
  console.log("Prompt:", entirePrompt);
  const fireflyImage = await fetch('https://firefly-api.adobe.io/v3/images/generate-async',
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cachedAccessToken}`,
        'Content-Type': 'application/json',
        'x-api-key': process.env.FIREFLY_SERVICES_CLIENT_ID || '',
        'x-model-version': 'image4_standard',
      },
      body: JSON.stringify({
      contentClass: "art",
      negativePrompt: "文字は含まない",
      numVariations: 3,
      prompt: entirePrompt,
      promptBiasingLocaleCode: "ja-JP",
      seeds: [1, 2, 3],
      size: {
        height: 2048,
        width: 2048
      },
      visualIntensity: 2
    }),
    }
  )
const imageData = await fireflyImage.json();

if(!imageData.jobId) {
    console.error("Image generation failed:", imageData);
    return NextResponse.json({ message: "画像生成に失敗しました", error: imageData.message
    }, { status: 500 });
}

let statusData;
let retries = 0;
const maxRetries = 10; // 最大リトライ回数
do {
    const statusRes = await fetch(imageData.statusUrl, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${cachedAccessToken}`,
            'x-api-key': process.env.FIREFLY_SERVICES_CLIENT_ID || '',
        },
    });
    statusData = await statusRes.json();
    if(statusData.status === 'succeeded'){
        console.log("Image generation succeeded:", statusData);
        return NextResponse.json({
            message: "Image generated successfully",
            result: statusData.result,
        });
    }
    await new Promise(resolve => setTimeout(resolve, 1000)); // 1秒待機
    retries++;
} while (statusData.status === 'pending' || statusData.status === 'running' && retries < maxRetries);
    
return NextResponse.json({
    message: "Image generation timeed out or failed"
  });
}

