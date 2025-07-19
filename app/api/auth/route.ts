export const GET = async () => {
    const url = 'https://ims-na1.adobelogin.com/ims/token/v3';
    const params = new URLSearchParams();
    params.append('client_id', process.env.FIREFLY_SERVICES_CLIENT_ID || '');
    params.append('client_secret', process.env.FIREFLY_SERVICES_CLIENT_SECRET || '');
    params.append('scope', process.env.FIREFLY_SERVICES_SCOPE || '');
    params.append('grant_type', 'client_credentials');

    const response = await fetch(url, {
        method: 'POST',
        body: params.toString(),
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
    });

    const data = await response.json();

    return Response.json(data, {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
    });
}