module.exports = async function handler(req, res) {
  const { transactionId } = req.query;
  if (!transactionId) {
    return res.status(400).json({ success: false, message: 'ID da transação não informado' });
  }

  const apiKey = process.env.BLACKCAT_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ success: false, message: 'Chave da API Blackcat não configurada no servidor' });
  }

  try {
    // Call Blackcat API status endpoint using native global fetch
    const response = await fetch(`https://api.blackcatoficial.com/api/sales/${transactionId}/status`, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey
      }
    });

    const data = await response.json();

    // Se o pagamento foi confirmado (PAID), envia a venda aprovada para a UTMify
    if (response.ok && data.success && data.data && data.data.status === 'PAID') {
      const utmifyToken = process.env.UTMIFY_API_TOKEN;
      if (utmifyToken) {
        try {
          const now = new Date();
          const formatDateUTC = (date) => {
            const pad = (num) => String(num).padStart(2, '0');
            return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
          };

          const blackcatSale = data.data || {};
          const customerInfo = blackcatSale.customer || {};
          const customerDoc = customerInfo.document || {};

          const utmifyPayload = {
            orderId: String(transactionId),
            platform: "Blackcat",
            paymentMethod: "pix",
            status: "paid",
            createdAt: blackcatSale.createdAt ? formatDateUTC(new Date(blackcatSale.createdAt)) : formatDateUTC(now),
            approvedDate: formatDateUTC(now),
            refundedAt: null,
            customer: {
              name: customerInfo.name || "Cliente",
              email: customerInfo.email || "cliente@email.com",
              phone: customerInfo.phone || null,
              document: customerDoc.number || customerInfo.document || null
            },
            products: [
              {
                id: "frete",
                name: "Taxa de Envio",
                planId: null,
                planName: null,
                quantity: 1,
                priceInCents: blackcatSale.amount || 3490
              }
            ],
            commission: {
              totalPriceInCents: blackcatSale.amount || 3490,
              gatewayFeeInCents: 0,
              userCommissionInCents: blackcatSale.amount || 3490
            },
            trackingParameters: {
              src: null,
              sck: null,
              utm_source: null,
              utm_campaign: null,
              utm_medium: null,
              utm_content: null,
              utm_term: null
            },
            isTest: false
          };

          console.log('Enviando para UTMify (paid):', JSON.stringify(utmifyPayload));

          const utmifyResponse = await fetch('https://api.utmify.com.br/api-credentials/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-token': utmifyToken
            },
            body: JSON.stringify(utmifyPayload)
          });
          const utmifyResText = await utmifyResponse.text();
          console.log('Resposta da UTMify (paid):', utmifyResponse.status, utmifyResText);
        } catch (utmifyError) {
          console.error('Erro ao enviar confirmação de pagamento para UTMify:', utmifyError);
        }
      }
    }

    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Erro na API /api/checkPixStatus:', error);
    return res.status(500).json({ success: false, message: 'Erro interno ao consultar status do PIX' });
  }
};
