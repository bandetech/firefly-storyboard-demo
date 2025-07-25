import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { Host_Grotesk } from "next/font/google";
import { addHookAliases } from "next/dist/server/require-hook";
import { error } from "console";

let cachedAccessToken: string | null = null;

export async function POST(request: Request) {
    // requestからJSONデータを取得
    const requestData = await request.json();
    if (!cachedAccessToken) {
        const params = new URLSearchParams();
        params.append('client_id', process.env.ACROBAT_SERVICES_CLIENT_ID || '');
        params.append('client_secret', process.env.ACROBAT_SERVICES_CLIENT_SECRET || '');
        //params.append('scope', process.env.ACROBAT_SERVICES_SCOPE || '');
        //params.append('grant_type', 'client_credentials');
        
        const response = await fetch('https://pdf-services-ue1.adobe.io/token', {
            method: 'POST',
            body: params.toString(),
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
        });

        if (!response.ok) {
            return NextResponse.json({ message: "Acrobat Servics API: authentication failed." }, { status: response.status });
        }
        const data = await response.json();
        cachedAccessToken = data.access_token;
        console.log("Acrobat Services API: access token retrieved.");
    }
    // Assetの作成
    const requestId = crypto.randomUUID();
    const assetResponse = await fetch('https://pdf-services-ue1.adobe.io/assets', {
        method: 'POST',
        headers: {
            'authorization': `Bearer ${cachedAccessToken}`,
            'x-api-key': process.env.ACROBAT_SERVICES_CLIENT_ID || '',
            'x-request-id': requestId,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        })
    });
    if (!assetResponse.ok) {
        return NextResponse.json({ message: "Failed to create asset." }, { status: assetResponse.status });
    }
    const assetData = await assetResponse.json();
    const uploadUri = assetData.uploadUri;
    const assetId = assetData.assetID;
    console.log("PDF Services: upload URI:", uploadUri);

    // Upload template file
    const templatePath = path.join(process.cwd(), "template.docx");
    console.log("PDF Services: Template file path:", templatePath);

    const fileBuffer = await readFile(templatePath);
    console.log("PDF Services: Template file read successfully, size:", fileBuffer.length);
    const fileuploadResponse = await fetch(uploadUri, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        },
        body: fileBuffer
    });
    if (!fileuploadResponse.ok) {
        let errorMessage = "Failed to upload template file.";
        try {
            const errorJson = await fileuploadResponse.json();
            if (errorJson.message) {
                errorMessage = errorJson.message;
            }
        } catch (e) {
            // JSONでなければ何もしない
            console.error("Error parsing upload response:", errorMessage);
        }
        return NextResponse.json({ message: errorMessage }, { status: fileuploadResponse.status });
    }
    console.log("PDF Services: Template file uploaded successfully.");

    // Generate PDF
    console.log("PDF Services: Request Data:", requestData);
    const generateResponse = await fetch('https://pdf-services-ue1.adobe.io/operation/documentgeneration', {
        method: 'POST',
        headers: {
            'authorization': `Bearer ${cachedAccessToken}`,
            'x-api-key': process.env.ACROBAT_SERVICES_CLIENT_ID || '',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            assetID: assetId,
            jsonDataForMerge:requestData
        })
    });
    if (!generateResponse.ok) {
        return NextResponse.json({ message: "Failed to generate PDF." }, { status: generateResponse.status });
    }
    console.log("PDF Services: PDF generated successfully.");
    //const generateData = await generateResponse.json();
    const downloadUri = generateResponse.headers.get('location');
    console.log("PDF Services: Download URI:", downloadUri);

    if (!downloadUri) {
        return NextResponse.json({ message: "Download URI not found in response." }, { status: 500 });
    }

    let statusData;
    let retries = 0;
    const maxRetries = 10; // 最大リトライ回数

    do {
        const statusRes = await fetch(downloadUri, {
            method: 'GET',
            headers: {
                'authorization': `Bearer ${cachedAccessToken}`,
                'x-api-key': process.env.ACROBAT_SERVICES_CLIENT_ID || '',
            },
        });
        statusData = await statusRes.json();
        console.log("PDF Services: Status Data:", statusData);
        if (statusData.status === 'done') {
            console.log("PDF Services: PDF generation succeeded:", statusData);
            const resultJson = statusData.asset.downloadUri;
            return NextResponse.json(resultJson);
        } else if (statusData.status === 'failed') {
            console.error("PDF Services: PDF generation failed:", statusData);
            return NextResponse.json({ message: "PDF generation failed", error: statusData.message }, { status: 500 });
        }
        await new Promise(resolve => setTimeout(resolve, 1000)); // 1秒待機
        retries++;
    } while (statusData.status === 'in progress' && retries < maxRetries);
    console.log("PDF Services: Max retries reached:", retries);
}