# Versión en internet de Canto (pensada para Hugging Face Spaces, plan gratis).
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    CANTO_HOST=0.0.0.0 \
    CANTO_PUERTO=7860 \
    CANTO_SIN_NAVEGADOR=1 \
    CANTO_BIBLIOTECA=/tmp/biblioteca \
    HF_HOME=/home/user/.cache/huggingface \
    TORCH_HOME=/home/user/.cache/torch

RUN useradd -m -u 1000 user
WORKDIR /home/user/app

# Torch solo para procesador (mucho más liviano que la versión con placa de video)
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

USER user
# Bajamos el modelo que separa la voz al armar la imagen, así la primera canción no espera.
RUN python -c "from demucs.pretrained import get_model; get_model('htdemucs')"

COPY --chown=user . .
EXPOSE 7860
CMD ["python", "-m", "canto.servidor"]
