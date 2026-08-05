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
    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Erro na API /api/checkPixStatus:', error);
    return res.status(500).json({ success: false, message: 'Erro interno ao consultar status do PIX' });
  }
};
