FROM mcr.microsoft.com/playwright:v1.66.1-noble
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get -o Acquire::Retries=1 update -qq && apt-get install -y --no-install-recommends orca dbus-x11 xdotool speech-dispatcher-espeak-ng pulseaudio xauth at-spi2-core locales fonts-dejavu-core && locale-gen pt_BR.UTF-8
