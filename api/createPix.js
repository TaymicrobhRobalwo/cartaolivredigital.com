module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido' });
  }

  const { amount, cpf, name, email, phone, address, trackingParameters } = req.body;
  if (!amount || !cpf || !name || !email) {
    return res.status(400).json({ success: false, message: 'Parâmetros obrigatórios ausentes' });
  }

  const apiKey = process.env.BLACKCAT_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ success: false, message: 'Chave da API Blackcat não configurada no servidor' });
  }

  try {
    const parsedAmount = parseInt(amount, 10);
    
    // Prepare the payload for Blackcat API
    const payload = {
      amount: parsedAmount,
      currency: 'BRL',
      paymentMethod: 'pix',
      items: [
        {
          title: parsedAmount === 3490 ? "Taxa de Envio SEDEX" : "Taxa de Envio PAC",
          unitPrice: parsedAmount,
          quantity: 1,
          tangible: false
        }
      ],
      customer: {
        name: name,
        email: email,
        phone: (phone || '11999999999').replace(/\D/g, ''),
        document: {
          number: cpf.replace(/\D/g, ''),
          type: 'cpf'
        }
      },
      pix: {
        expiresInDays: 1
      }
    };

    // If address is provided, attach it as shipping info
    if (address) {
      payload.shipping = {
        name: name,
        street: address.logradouro || '',
        number: address.numero || '',
        complement: address.complemento || '',
        neighborhood: address.bairro || '',
        city: address.cidade || '',
        state: address.estado || '',
        zipCode: (address.cep || '').replace(/\D/g, '')
      };
    }

    // Call Blackcat API using native global fetch
    const response = await fetch('https://api.blackcatoficial.com/api/sales/create-sale', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    // Se a criação do Pix no Blackcat foi bem-sucedida, envia a venda pendente para a UTMify
    if (response.ok && data.success && data.data && data.data.transactionId) {
      const utmifyToken = process.env.UTMIFY_API_TOKEN;
      if (utmifyToken) {
        try {
          const now = new Date();
          const formatDateUTC = (date) => {
            const pad = (num) => String(num).padStart(2, '0');
            return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
          };

          const safeParams = {
            src: (trackingParameters && trackingParameters.src) || null,
            sck: (trackingParameters && trackingParameters.sck) || null,
            utm_source: (trackingParameters && trackingParameters.utm_source) || null,
            utm_campaign: (trackingParameters && trackingParameters.utm_campaign) || null,
            utm_medium: (trackingParameters && trackingParameters.utm_medium) || null,
            utm_content: (trackingParameters && trackingParameters.utm_content) || null,
            utm_term: (trackingParameters && trackingParameters.utm_term) || null
          };

          const utmifyPayload = {
            orderId: String(data.data.transactionId),
            platform: "Blackcat",
            paymentMethod: "pix",
            status: "waiting_payment",
            createdAt: formatDateUTC(now),
            approvedDate: null,
            refundedAt: null,
            customer: {
              name: name,
              email: email,
              phone: (phone || '').replace(/\D/g, '') || null,
              document: (cpf || '').replace(/\D/g, '') || null
            },
            products: [
              {
                id: "frete",
                name: parsedAmount === 3490 ? "Taxa de Envio SEDEX" : "Taxa de Envio PAC",
                planId: null,
                planName: null,
                quantity: 1,
                priceInCents: parsedAmount
              }
            ],
            commission: {
              totalPriceInCents: parsedAmount,
              gatewayFeeInCents: 0,
              userCommissionInCents: parsedAmount
            },
            trackingParameters: safeParams,
            isTest: false
          };

          console.log('Enviando para UTMify (waiting_payment):', JSON.stringify(utmifyPayload));

          const utmifyResponse = await fetch('https://api.utmify.com.br/api-credentials/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-token': utmifyToken
            },
            body: JSON.stringify(utmifyPayload)
          });
          const utmifyResText = await utmifyResponse.text();
          console.log('Resposta da UTMify (waiting_payment):', utmifyResponse.status, utmifyResText);
        } catch (utmifyError) {
          console.error('Erro ao enviar venda pendente para UTMify:', utmifyError);
        }
      }
    }

    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Erro na API /api/createPix:', error);
    return res.status(500).json({ success: false, message: 'Erro interno ao criar PIX' });
  }
};
