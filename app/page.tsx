'use client'
import Image from "next/image";
import { useRef, useState } from "react";

type Scene = {
  scene: string;
  time: string;
  theme: string;
  visual: string;
  narration: string;
};

type Story = {
  scenes: Scene[];
};

export default function Home() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [sceneImages, setSceneImages] = useState<string[][]>([]);
  const [story, setStory] = useState<Story>({ scenes: [] });
  // 選択された画像インデックスをsceneごとに管理
  const [selectedImages, setSelectedImages] = useState<number[]>([]);

  // 各sceneのvisualごとに画像生成
  const handleSceneImages = async () => {
    const text = textareaRef.current?.value || '';
    const parseRes = await fetch('/api/parse', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    const parseResponse = await parseRes.json();
    setStory(parseResponse.json);

    if (!parseResponse.json.scenes || parseResponse.json.scenes.length === 0) {
      setSceneImages([]);
      return;
    }

    // visualごとに画像生成APIを並列呼び出し
    const promises = parseResponse.json.scenes.map(async (scene: Scene) => {
      const res = await fetch('/api/createStoryBoard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scene.visual }),
      });
      const response = await res.json();
      if (Array.isArray(response.result.outputs)) {
        // 全ての画像URLを配列で返す
        return response.result.outputs
          .map((output: any) => output.image?.url)
          .filter((url: string | undefined) => !!url);
      }
      return [];
    });
    const results = await Promise.all(promises); // resultsは string[][] 型
    setSceneImages(results);
  };

  // ラジオボタン変更時の処理
  const handleSelectImage = (sceneIdx: number, imgIdx: number) => {
    const newSelected = [...selectedImages];
    newSelected[sceneIdx] = imgIdx;
    setSelectedImages(newSelected);
  };

  return (
    <main className="min-h-screen p-8 pb-20 gap-4 sm:p-20 flex flex-col">
      <Image
        className="dark:invert"
        src="/next.svg"
        alt="Next.js logo"
        width={180}
        height={38}
        priority
      />
      <div>
        ここにストーリーをペーストしてください；
      </div>
      <textarea
        ref={textareaRef}
        className="mt-2 w-full h-120 p-2 border rounded resize-none"
        placeholder="ここにテキストを入力してください"
      />
      <div className="flex gap-4 items-center flex-col sm:flex-row">
        <button
          type="button"
          className="rounded-full border border-solid border-blue-500 transition-colors flex items-center justify-center bg-blue-500 text-white gap-2 hover:bg-blue-700 font-medium text-sm sm:text-base h-10 sm:h-12 px-4 sm:px-5 sm:w-auto"
          onClick={handleSceneImages}
        >
          ストーリーボードを作成
        </button>
      </div>
      {/* 2カラム表示 */}
      <div className="mt-8 flex flex-col gap-4">
        {story.scenes.map((scene, idx) => (
          <div key={idx} className="grid grid-cols-2 gap-4 items-stretch">
            {/* 左: 画像（複数対応） */}
            <div className="p-4 rounded flex flex-row flex-nowrap gap-2 w-full overflow-x-auto items-center h-full min-h-[170px]">
              {sceneImages[idx] && sceneImages[idx].length > 0 ? (
                sceneImages[idx].map((url: string, imgIdx: number) => (
                  <div key={imgIdx} className="relative">
                    <img
                      src={url}
                      alt={`Scene ${idx + 1} Image ${imgIdx + 1}`}
                      className="w-64 h-auto border rounded"
                    />
                    <input
                      type="checkbox"
                      name={`scene-image-${idx}`}
                      checked={selectedImages[idx] === imgIdx}
                      onChange={() => handleSelectImage(idx, imgIdx)}
                      className="absolute top-2 right-2 w-5 h-5 accent-blue-500 bg-white bg-opacity-80 rounded"
                      style={{ zIndex: 10 }}
                    />
                  </div>
                ))
              ) : (
                <div className="w-full h-32 rounded flex items-center justify-center text-gray-400">
                  画像なし
                </div>
              )}
            </div>
            {/* 右: シーン情報 */}
            <div className="border p-4 rounded flex flex-col justify-center h-full min-h-[170px]">
              <h3 className="font-bold mb-2">{scene.scene}</h3>
              <p>時間: {scene.time}</p>
              <p>テーマ: {scene.theme}</p>
              <p>映像: {scene.visual}</p>
              <p>ナレーション: {scene.narration}</p>
            </div>
          </div>
        ))}
        {story.scenes.length === 0 && <div></div>}
      </div>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center"></footer>
    </main>
  );
}
