---
title: "Kubernetes YAML Files, Line by Line"
slug: "kubernetes-yaml-files-line-by-line"
section: "Cloud & DevOps"
group: "DevOps Tools"
order: 6021
icon: "📝"
cover: "https://images.unsplash.com/photo-1769700016169-a3aff2356663"
coverPosition: "50%"
---

<callout icon="📝" color="yellow_bg">
<b>A Kubernetes file is an order form. Four fields are always at the top: which version of the form, which kind of thing, what is it called, how should it be.</b>

- <code>apiVersion</code>, <code>kind</code>, <code>metadata</code>, <code>spec</code>. Nearly every file has them
- <b>Labels</b> are name tags, <b>selectors</b> look for them. If they do not match, everything looks fine and nothing works
- Let a program check the file <b>before</b> the cluster sees it
</callout>


<table-of-contents />

---

## In plain words

You fill in an <b>order form</b> at a furniture shop:

- Which form? (<code>apiVersion</code>)
- What: table, chair, cupboard? (<code>kind</code>)
- What is written on the parcel? (<code>metadata</code>)
- Size, colour, number? (<code>spec</code>)

And if you order a table and six chairs that belong together, you write the same <b>note</b> on all of them: "dining room". That is a <b>label</b>. The shop finds the parts by the notes, not by the order in which you wrote the forms.

Where the comparison stops: a shop delivers once. Kubernetes keeps your form for ever and constantly checks whether everything still looks like that.

The format itself, <b>YAML</b>, works with <b>indentation</b>: two spaces per level, never tabs. A dash is an item in a list.

---

## The example

A small shop: a program in two copies, settings, a password, a disk. Five files, which belong together like this:

![Who points to whom](cs-k8s-yaml-parts.svg)

---

## 1. Deployment: the program

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
  labels:
    app: shop
spec:
  replicas: 2
  selector:
    matchLabels:
      app: shop              # I look after pods with this tag
  template:                  # from here on: what each pod looks like
    metadata:
      labels:
        app: shop            # must match the selector
    spec:
      securityContext:
        runAsNonRoot: true
      containers:
        - name: shop
          image: registry.example.com/shop:1.4.2
          ports:
            - containerPort: 8080
          env:
            - name: LANGUAGE
              valueFrom:
                configMapKeyRef:
                  name: shop-config
                  key: language
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: shop-secret
                  key: db-password
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
            limits:
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
          livenessProbe:
            httpGet:
              path: /alive
              port: 8080
          volumeMounts:
            - name: files
              mountPath: /app/files
      volumes:
        - name: files
          persistentVolumeClaim:
            claimName: shop-files
```

| Line | Meaning |
| --- | --- |
| <code>replicas: 2</code> | Always two of them |
| <code>selector</code> | By this tag the Deployment recognises its pods. Can not be changed later |
| <code>template</code> | The biscuit cutter for each pod. It has <b>its own</b> <code>metadata</code> and <code>spec</code> |
| <code>image</code> | With a fixed version |
| <code>env … valueFrom</code> | Take the value from the ConfigMap or the Secret |
| <code>cpu: 250m</code> | 250 thousandths, a quarter of a processor |
| <code>memory: 256Mi</code> | 256 × 1024 × 1024 bytes |
| <code>readinessProbe</code> | From when on may visitors come? |
| <code>volumeMounts</code> and <code>volumes</code> | Below: which disk. Above: where does it appear? Connected by the name <i>files</i> |

---

## 2. Service: the fixed address

```yaml
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  type: ClusterIP
  selector:
    app: shop                # send requests to pods with this tag
  ports:
    - port: 80               # this is how others call me
      targetPort: 8080       # this is where the program listens
```

Other pods now reach the shop under <code>http://shop</code>, no matter which pods are running at the moment.

---

## 3. ConfigMap: settings

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-config
data:
  language: en
  retries: "3"               # everything here is text, therefore quotes
```

---

## 4. Secret: passwords

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: shop-secret
type: Opaque
stringData:
  db-password: "<your-password>"
```

With <code>stringData</code> you write plain text, and Kubernetes converts it into Base64 by itself. In many examples there is <code>data</code> with the already converted text, which <b>looks</b> encrypted. It is not:

```bash
converted=$(echo -n "hello" | base64); echo "same as before? $([ "$converted" = hello ] && echo yes || echo no, it looks like nonsense)"
echo "turned back by anyone, without a key: $(echo "$converted" | base64 -d)"
```

Output:

```text
same as before? no, it looks like nonsense
turned back by anyone, without a key: hello
```

So such a file <b>never</b> goes into Git with a real password. Ways out: External Secrets (fetches from AWS Secrets Manager or Vault), Sealed Secrets or SOPS (really encrypted).

---

## 5. PersistentVolumeClaim: a disk

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-files
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
```

You only order "1 GB that stays". Which disk it becomes (EBS in AWS, a folder in Minikube) is decided by the <b>StorageClass</b>. You rarely write a <b>PersistentVolume</b>, the disk itself, by hand any more.

<b>ReadWriteOnce</b> = can be written by <b>one computer</b>. If the two shop pods land on different computers, the second one waits for ever. For shared files you need <code>ReadWriteMany</code> (EFS, NFS), or better object storage: [S3: Object Storage](/wiki/computer-science/s3-object-storage).

---

## Checking before the cluster complains

These five files were really checked here against the rules of Kubernetes 1.37. Then the same with three typical mistakes. Save the five examples above as files, install the checker with <code>pip install kubernetes-validate</code>, and try it yourself:

```bash
check() { kubernetes-validate --strict -k 1.37 "$@" 2>&1 | sed -E 's/^(INFO|ERROR) +//; s/ against version 1.37//'; }
check deployment.yaml service.yaml configmap.yaml secret.yaml persistentvolumeclaim.yaml
echo "--- with mistakes"
sed 's/replicas: 2/replica: 2/' deployment.yaml > a.yaml; sed 's/retries: "3"/retries: 3/' configmap.yaml > b.yaml; sed 's/port: 80$/port: eighty/' service.yaml > c.yaml
check a.yaml b.yaml c.yaml
```

Output:

```text
deployment.yaml passed for resource deployment/shop
service.yaml passed for resource service/shop
configmap.yaml passed for resource configmap/shop-config
secret.yaml passed for resource secret/shop-secret
persistentvolumeclaim.yaml passed for resource persistentvolumeclaim/shop-files
--- with mistakes
a.yaml did not validate for resource deployment/shop: spec: Additional properties are not allowed ('replica' was unexpected)
b.yaml did not validate for resource configmap/shop-config: data.retries: 3 is not of type 'string', 'null'
c.yaml did not validate for resource service/shop: spec.ports.0.port: 'eighty' is not of type 'integer'
```

With a real cluster <code>kubectl apply --dry-run=server -f .</code> does this, and even more thoroughly.

### What this check does not find

Whether the <b>name tags</b> fit together. That is syntactically correct and yet broken. A small check of our own:

```bash
cat > fit.py <<'E'
import re, sys
def grab(f, pat): return re.findall(pat, open(f).read())
dep, svc = "deployment.yaml", sys.argv[1]
pod_tag = grab(dep, r"labels:\s+app: (\S+)")[-1]; svc_tag = grab(svc, r"selector:\s+app: (\S+)")[0]
target, listens = grab(svc, r"targetPort: (\d+)")[0], grab(dep, r"containerPort: (\d+)")[0]
print("tag: ", svc_tag, "->", pod_tag, "ok" if svc_tag == pod_tag else "DOES NOT FIT: the service finds no pods")
print("port:", target, "->", listens, "ok" if target == listens else "DOES NOT FIT: connection refused")
E
python3 fit.py service.yaml; sed 's/app: shop/app: Shop/; s/8080/3000/' service.yaml > wrong.yaml; echo "---"; python3 fit.py wrong.yaml
```

Output:

```text
tag:  shop -> shop ok
port: 8080 -> 8080 ok
---
tag:  Shop -> shop DOES NOT FIT: the service finds no pods
port: 3000 -> 8080 DOES NOT FIT: connection refused
```

In the cluster you see it like this: <code>kubectl get endpointslices</code>. If there are no addresses behind the service, the tags do not match, or no pod is ready.

---

## One set of files, several environments

Test needs 1 copy, production 10. Copying the files means that at some point they differ in things that should be the same.

- <b>Kustomize</b> (built into kubectl): a base, and per environment only the differences. Simple.
- <b>Helm:</b> templates with placeholders and packages for finished software ("install PostgreSQL"). Mighty, but harder to read.
- <b>GitOps</b> (Argo CD, Flux): the files are in Git, and a program in the cluster ensures that the cluster looks like that. The thermostat for the thermostat.

---

## Common mistakes

- <b>Tags do not match.</b>
- <b>Indentation wrong.</b> YAML often takes it without complaining and understands something else.
- <b>Numbers and yes/no without quotes in ConfigMaps.</b>
- <b>Secrets in Git.</b>
- <b>Namespace forgotten.</b> The service is there, just in a different drawer. Across drawers it is called <code>shop.other-namespace</code>.
- <b>Old <code>apiVersion</code></b> copied from old instructions. <code>extensions/v1beta1</code> has not existed for years.
- <b>Image without a version.</b>

---

## Deep dive (interview Q&A)

<toggle>
Which four fields does almost every object have?

apiVersion, kind, metadata and spec. (ConfigMap and Secret have data instead of spec.)
</toggle>

<toggle>
What are labels and selectors for?

Labels mark objects. Selectors find them. This is how Deployment and Service find their pods.
</toggle>

<toggle>
What is the difference between port, targetPort and containerPort?

port is the port of the service, targetPort the one in the pod to which it forwards. containerPort in the pod is only documentation.
</toggle>

<toggle>
What is the difference between data and stringData?

data expects Base64, stringData takes plain text and converts it.
</toggle>

<toggle>
What is the difference between a PV, a PVC and a StorageClass?

The PVC is the request, the PV the actual storage, and the StorageClass says how it is created automatically.
</toggle>

<toggle>
What does ReadWriteOnce mean?

Read and write by pods on a single node.
</toggle>

<toggle>
When Kustomize, when Helm?

Kustomize for your own applications with small differences, Helm for packages and complicated templates.
</toggle>

---

## Interview cheatsheet

- Form, kind, name, wish.
- selector = labels of the template.
- port → targetPort.
- Requests always, memory limit too.
- Base64 can be read by anyone.
- Validate before applying.

## Where this leads

- [Kubernetes: The Big Picture](/wiki/computer-science/kubernetes-the-big-picture): the ideas behind it
- [How a Request Travels Through Kubernetes](/wiki/computer-science/how-a-request-travels-through-kubernetes): these five in action
- [Deploy on Your Laptop with Minikube](/wiki/computer-science/deploy-on-your-laptop-with-minikube): applying them to a real small cluster
- [Infrastructure as Code](/wiki/computer-science/infrastructure-as-code): describing instead of clicking, everywhere

Sources: [Kubernetes, Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/), [persistent volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/). The files were checked with the program kubernetes-validate, not applied to a cluster.
