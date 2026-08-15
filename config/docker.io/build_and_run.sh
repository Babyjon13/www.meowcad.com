#!/bin/bash
 
docker build -t meowcad .
docker run -d -p 80:80 -p 443:443 --name meowcad_container meowcad
docker ps
