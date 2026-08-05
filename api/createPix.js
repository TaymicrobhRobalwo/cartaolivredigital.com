module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido' });
  }

  const { amount, cpf, name, email, phone, address } = req.body;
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
    return res.status(response.status).json(data);
  } catch (error) {
    console.error('Erro na API /api/createPix:', error);
    return res.status(500).json({ success: false, message: 'Erro interno ao criar PIX' });
  }
};
