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
          const formatDate = (date) => {
            const pad = (num) => String(num).padStart(2, '0');
            return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
          };

          const utmifyPayload = {
            orderId: transactionId,
            platform: "Blackcat",
            paymentMethod: "pix",
            status: "paid",
            approvedDate: formatDate(now)
          };

          await fetch('https://api.utmify.com.br/api-credentials/orders', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-token': utmifyToken
            },
            body: JSON.stringify(utmifyPayload)
          });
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
