module.exports = async function handler(req, res) {
  // Support both GET query and POST body parameters
  const { cpf } = req.query;
  const queryCpf = cpf || (req.body && req.body.cpf);

  if (!queryCpf) {
    return res.status(400).json({ error: true, message: 'CPF não informado' });
  }

  const token = process.env.APISEGURA_TOKEN;
  if (!token) {
    return res.status(500).json({ error: true, message: 'Chave da APIsegura não configurada no servidor' });
  }

  try {
    const cleanCpf = queryCpf.replace(/\D/g, '');
    
    // Call APIsegura using native global fetch
    const response = await fetch(`https://search.apisegura.cloud/cpf?token=${token}&cpf=${cleanCpf}`);
    if (!response.ok) {
      return res.status(response.status).json({ error: true, message: 'Erro ao consultar APIsegura' });
    }

    const data = await response.json();
    if (data && data.documento && data.nome) {
      // Format birthdate from YYYY-MM-DD to DD/MM/YYYY
      let nascimento = data.nascimento || '';
      if (nascimento && nascimento.includes('-')) {
        const parts = nascimento.split('-');
        if (parts.length === 3) {
          nascimento = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
      }

      return res.status(200).json({
        error: false,
        cpf: data.documento,
        nome: data.nome,
        nascimento: nascimento,
        sexo: data.sexo || '',
        nome_mae: data.nome_mae || ''
      });
    } else {
      return res.status(404).json({ error: true, message: 'CPF não encontrado ou dados inválidos' });
    }
  } catch (error) {
    console.error('Erro na API /api/cpf:', error);
    return res.status(500).json({ error: true, message: 'Erro interno ao consultar CPF' });
  }
};
